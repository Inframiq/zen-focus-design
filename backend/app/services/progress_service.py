import uuid
from datetime import date, datetime, timedelta, timezone

from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import func, or_, select
from sqlalchemy.dialects.postgresql import insert

from app.models.attention_score import AttentionScore
from app.models.focus_session import FocusSession
from app.models.habit import Habit
from app.models.habit_log import HabitLog
from app.models.user import User
from app.utils.scoring import (
    calculate_daily_score, calculate_weekly_rolling_average,
    calculate_streak, get_current_level,
)
from app.utils.timezone import local_day_bounds, today_in_tz


async def get_focus_totals(db: AsyncSession, user_id: uuid.UUID, start, end) -> tuple[int, int, int]:
    """(focus_minutes, distractions, sessions) for sessions finished in [start, end)."""
    result = await db.execute(
        select(
            func.coalesce(func.sum(FocusSession.actual_duration), 0),
            func.coalesce(func.sum(FocusSession.distraction_count), 0),
            func.count(FocusSession.id),
        ).where(
            FocusSession.user_id == user_id,
            FocusSession.status == "completed",
            FocusSession.ended_at >= start,
            FocusSession.ended_at < end,
        )
    )
    row = result.one()
    return int(row[0]), int(row[1]), int(row[2])


async def get_habit_counts(db: AsyncSession, user_id: uuid.UUID, day: date) -> tuple[int, int]:
    """(completed, total) over the user's active habits."""
    active = (Habit.user_id == user_id, Habit.is_active == True)
    total = (await db.execute(select(func.count(Habit.id)).where(*active))).scalar_one()
    completed = (await db.execute(
        select(func.count(HabitLog.id))
        .join(Habit, Habit.id == HabitLog.habit_id)
        .where(*active, HabitLog.completed_on == day)
    )).scalar_one()
    return completed, total


async def upsert_daily_score(
    db: AsyncSession, user: User, reported_distractions: int = 0, day: date | None = None
) -> tuple[AttentionScore, int]:
    """Recalculate the score of a day in the user's timezone: today, or an earlier one for a session sent late."""
    day = day or today_in_tz(user.timezone)
    focus_minutes, distraction_count, sessions_today = await get_focus_totals(
        db, user.id, *local_day_bounds(user.timezone, day)
    )
    # Keep the highest count seen today: the phone reports its count separately.
    saved = (await db.execute(
        select(AttentionScore.distraction_count, AttentionScore.habits_completed, AttentionScore.habits_total)
        .where(AttentionScore.user_id == user.id, AttentionScore.calculation_date == day)
    )).one_or_none()
    distraction_count = max(distraction_count, reported_distractions, saved.distraction_count if saved else 0)
    if saved and day < today_in_tz(user.timezone):
        # Habits may have been added or removed since that day
        habits_completed, habits_total = saved.habits_completed, saved.habits_total
    else:
        habits_completed, habits_total = await get_habit_counts(db, user.id, day)

    values = {
        "focus_minutes": focus_minutes,
        "habits_completed": habits_completed,
        "habits_total": habits_total,
        "distraction_count": distraction_count,
        "calculated_at": datetime.now(timezone.utc),
        **calculate_daily_score(
            focus_minutes, habits_completed, habits_total, distraction_count, user.discipline_mode
        ),
    }
    # Upsert, because several screens can ask for the first score of the day at once.
    score = (await db.execute(
        insert(AttentionScore)
        .values(user_id=user.id, calculation_date=day, **values)
        .on_conflict_do_update(index_elements=["user_id", "calculation_date"], set_=values)
        .returning(AttentionScore)
        .execution_options(populate_existing=True)
    )).scalar_one()
    await db.commit()
    return score, sessions_today


async def get_streak(db: AsyncSession, user: User) -> dict:
    """Only days with focus time or a completed habit count, not idle days."""
    result = await db.execute(
        select(AttentionScore.calculation_date).where(
            AttentionScore.user_id == user.id,
            or_(AttentionScore.focus_minutes > 0, AttentionScore.habits_completed > 0),
        )
    )
    return calculate_streak([str(d) for d in result.scalars()], today_in_tz(user.timezone))


async def get_progress_summary(db: AsyncSession, user: User) -> dict:
    # Today's score
    score, focus_sessions_today = await upsert_daily_score(db, user)

    # 7-day history for rolling average
    today = today_in_tz(user.timezone)
    week_ago = today - timedelta(days=6)
    result = await db.execute(
        select(AttentionScore)
        .where(AttentionScore.user_id == user.id, AttentionScore.calculation_date >= week_ago)
        .order_by(AttentionScore.calculation_date)
    )
    week_scores = result.scalars().all()
    score_values = [s.total_score for s in week_scores]
    weekly_avg = calculate_weekly_rolling_average(score_values)

    streak_data = await get_streak(db, user)

    yesterday = next((s for s in week_scores if s.calculation_date == today - timedelta(days=1)), None)

    # Discipline tracker (7-day habit grid)
    tracker = {}
    for s in week_scores:
        tracker[str(s.calculation_date)] = {
            "score": s.total_score,
            "habits_completed": s.habits_completed,
            "habits_total": s.habits_total,
        }

    weekly_focus_minutes = sum(s.focus_minutes for s in week_scores)

    return {
        "today_score": score.total_score,
        "score_delta": score.total_score - yesterday.total_score if yesterday else 0,
        "has_yesterday": yesterday is not None,
        "current_streak": streak_data["current_streak"],
        "longest_streak": streak_data["longest_streak"],
        "weekly_average": weekly_avg,
        "weekly_focus_minutes": weekly_focus_minutes,
        "focus_sessions_today": focus_sessions_today,
        "focus_minutes_today": score.focus_minutes,
        "daily_focus_goal_hours": user.daily_focus_goal or 2,
        "discipline_tracker": tracker,
        "current_level": get_current_level(score.total_score),
    }


async def get_attention_history(db: AsyncSession, user: User, period: str) -> list[dict]:
    days_map = {"week": 7, "month": 30, "3months": 90}
    days = days_map.get(period, 7)
    since = today_in_tz(user.timezone) - timedelta(days=days - 1)

    result = await db.execute(
        select(AttentionScore)
        .where(AttentionScore.user_id == user.id, AttentionScore.calculation_date >= since)
        .order_by(AttentionScore.calculation_date)
    )
    scores = result.scalars().all()
    return [{"date": s.calculation_date, "score": s.total_score} for s in scores]
