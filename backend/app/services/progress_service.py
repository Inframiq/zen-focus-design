import uuid
from datetime import date, timedelta

from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func

from app.models.attention_score import AttentionScore
from app.models.focus_session import FocusSession
from app.models.habit import Habit
from app.models.habit_log import HabitLog
from app.models.user import User
from app.utils.scoring import (
    calculate_daily_score, calculate_weekly_rolling_average,
    calculate_streak, get_ladder_levels, get_current_level,
)


async def get_today_focus_minutes(db: AsyncSession, user_id: uuid.UUID) -> tuple[int, int, int]:
    """Returns (total_focus_minutes, total_distraction_count, sessions_count) for today."""
    today = date.today()
    result = await db.execute(
        select(
            func.coalesce(func.sum(FocusSession.actual_duration), 0),
            func.coalesce(func.sum(FocusSession.distraction_count), 0),
            func.count(FocusSession.id),
        ).where(
            FocusSession.user_id == user_id,
            FocusSession.status == "completed",
            func.date(FocusSession.started_at) == today,
        )
    )
    row = result.one()
    return int(row[0]), int(row[1]), int(row[2])


async def get_today_habit_counts(db: AsyncSession, user_id: uuid.UUID) -> tuple[int, int]:
    """Returns (habits_completed, habits_total) for today."""
    total_result = await db.execute(
        select(func.count()).where(Habit.user_id == user_id, Habit.is_active == True)
    )
    total = total_result.scalar_one()

    today = date.today()
    completed_result = await db.execute(
        select(func.count(HabitLog.id.distinct())).where(
            HabitLog.user_id == user_id,
            func.date(HabitLog.completed_at) == today,
        )
    )
    completed = completed_result.scalar_one()
    return completed, total


async def upsert_daily_score(db: AsyncSession, user_id: uuid.UUID, discipline_mode: str) -> tuple["AttentionScore", int]:
    focus_minutes, distraction_count, sessions_today = await get_today_focus_minutes(db, user_id)
    habits_completed, habits_total = await get_today_habit_counts(db, user_id)

    scores = calculate_daily_score(focus_minutes, habits_completed, habits_total, distraction_count, discipline_mode)

    today = date.today()
    result = await db.execute(
        select(AttentionScore).where(
            AttentionScore.user_id == user_id,
            AttentionScore.calculation_date == today,
        )
    )
    existing = result.scalar_one_or_none()

    if existing:
        existing.total_score = scores["total_score"]
        existing.focus_component = scores["focus_component"]
        existing.habit_component = scores["habit_component"]
        existing.distraction_component = scores["distraction_component"]
        existing.focus_minutes = focus_minutes
        existing.habits_completed = habits_completed
        existing.habits_total = habits_total
        existing.distraction_count = distraction_count
        await db.commit()
        await db.refresh(existing)
        return existing, sessions_today

    score = AttentionScore(
        user_id=user_id,
        calculation_date=today,
        focus_minutes=focus_minutes,
        habits_completed=habits_completed,
        habits_total=habits_total,
        distraction_count=distraction_count,
        **scores,
    )
    db.add(score)
    await db.commit()
    await db.refresh(score)
    return score, sessions_today


async def get_progress_summary(db: AsyncSession, user: User) -> dict:
    # Today's score
    score, focus_sessions_today = await upsert_daily_score(db, user.id, user.discipline_mode)

    # 7-day history for rolling average
    week_ago = date.today() - timedelta(days=6)
    result = await db.execute(
        select(AttentionScore)
        .where(AttentionScore.user_id == user.id, AttentionScore.calculation_date >= week_ago)
        .order_by(AttentionScore.calculation_date)
    )
    week_scores = result.scalars().all()
    score_values = [s.total_score for s in week_scores]
    weekly_avg = calculate_weekly_rolling_average(score_values)

    # Streak
    all_dates_result = await db.execute(
        select(AttentionScore.calculation_date)
        .where(AttentionScore.user_id == user.id, AttentionScore.total_score > 0)
    )
    activity_dates = [str(row[0]) for row in all_dates_result.all()]
    streak_data = calculate_streak(activity_dates)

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


async def get_attention_history(db: AsyncSession, user_id: uuid.UUID, period: str) -> list[dict]:
    days_map = {"week": 7, "month": 30, "3months": 90}
    days = days_map.get(period, 7)
    since = date.today() - timedelta(days=days - 1)

    result = await db.execute(
        select(AttentionScore)
        .where(AttentionScore.user_id == user_id, AttentionScore.calculation_date >= since)
        .order_by(AttentionScore.calculation_date)
    )
    scores = result.scalars().all()
    return [{"date": s.calculation_date, "score": s.total_score} for s in scores]
