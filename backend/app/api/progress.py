from fastapi import APIRouter, Depends, Query, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from typing import Literal

from app.core.database import get_db
from app.core.features import get_subscription
from app.api.deps import get_current_user
from app.models.user import User
from app.models.subscription import Subscription
from app.schemas.progress import ProgressSummaryResponse, ReportDistractionsRequest, AttentionHistoryPoint, StreakResponse
from app.services import progress_service
from app.utils.scoring import get_ladder_levels
from app.utils.timezone import today_in_tz

router = APIRouter()


@router.get("/summary", response_model=ProgressSummaryResponse)
async def progress_summary(
    current_user: User = Depends(get_current_user),
    sub: Subscription | None = Depends(get_subscription),
    db: AsyncSession = Depends(get_db),
):
    return await progress_service.get_progress_summary(db, current_user)


@router.put("/distractions", status_code=204)
async def report_distractions(
    body: ReportDistractionsRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """The phone's count of social app opens today."""
    await progress_service.upsert_daily_score(db, current_user, reported_distractions=body.count)


@router.get("/attention-history", response_model=list[AttentionHistoryPoint])
async def attention_history(
    period: Literal["week", "month", "3months"] = Query("week"),
    current_user: User = Depends(get_current_user),
    sub: Subscription | None = Depends(get_subscription),
    db: AsyncSession = Depends(get_db),
):
    is_pro = sub is not None and sub.is_pro

    # Free users can only access the last 7 days
    if not is_pro and period != "week":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail={
                "code": "PRO_REQUIRED",
                "message": "Monthly and 3-month history requires a Pro subscription.",
                "feature": "advanced_analytics",
                "upgrade_hint": "Upgrade to Pro at /subscriptions/plans",
            },
        )

    return await progress_service.get_attention_history(db, current_user, period)


@router.get("/streak", response_model=StreakResponse)
async def streak(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    return await progress_service.get_streak(db, current_user)


@router.get("/ladder")
async def ladder(
    current_user: User = Depends(get_current_user),
    sub: Subscription | None = Depends(get_subscription),
    db: AsyncSession = Depends(get_db),
):
    from sqlalchemy import select
    from app.models.attention_score import AttentionScore

    is_pro = sub is not None and sub.is_pro

    result = await db.execute(
        select(AttentionScore).where(
            AttentionScore.user_id == current_user.id,
            AttentionScore.calculation_date == today_in_tz(current_user.timezone),
        )
    )
    score_row = result.scalar_one_or_none()
    current_score = score_row.total_score if score_row else 0
    levels = get_ladder_levels(current_score)

    # Free plan: levels 4 and 5 are locked regardless of score
    if not is_pro:
        for lvl in levels:
            if lvl["level"] >= 4:
                lvl["is_unlocked"] = False
                lvl["is_current"] = False
                lvl["locked_reason"] = "Upgrade to Pro to unlock the full Attention Ladder"

    return {"levels": levels, "is_pro": is_pro}


@router.get("/insights")
async def behavior_insights(
    current_user: User = Depends(get_current_user),
    sub: Subscription | None = Depends(get_subscription),
    db: AsyncSession = Depends(get_db),
):
    """Pro only — personalized behavior analysis from the last 7 days."""
    is_pro = sub is not None and sub.is_pro
    if not is_pro:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail={
                "code": "PRO_REQUIRED",
                "message": "Behavior Insights requires a Pro subscription.",
                "feature": "behavior_insights",
                "upgrade_hint": "Upgrade to Pro at /subscriptions/plans",
            },
        )

    from datetime import timedelta
    from sqlalchemy import select
    from app.models.attention_score import AttentionScore
    from app.agents.behavior_analysis_agent import BehaviorAnalysisAgent

    since = today_in_tz(current_user.timezone) - timedelta(days=7)
    result = await db.execute(
        select(AttentionScore)
        .where(AttentionScore.user_id == current_user.id, AttentionScore.calculation_date >= since)
        .order_by(AttentionScore.calculation_date)
    )
    scores = result.scalars().all()

    stats = {
        "attention_scores": [{"date": str(s.calculation_date), "score": s.total_score} for s in scores],
        "avg_focus_minutes": sum(s.focus_minutes for s in scores) / max(len(scores), 1),
        "avg_distraction_count": sum(s.distraction_count for s in scores) / max(len(scores), 1),
        "avg_habit_rate": sum(
            s.habits_completed / max(s.habits_total, 1) for s in scores
        ) / max(len(scores), 1),
    }

    agent = BehaviorAnalysisAgent()
    insights = await agent.analyze(stats)
    return {"insights": insights, "generated_for_days": len(scores)}
