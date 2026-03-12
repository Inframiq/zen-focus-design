from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession
from typing import Literal

from app.core.database import get_db
from app.api.deps import get_current_user
from app.models.user import User
from app.schemas.progress import ProgressSummaryResponse, AttentionHistoryPoint, StreakResponse
from app.services import progress_service
from app.utils.scoring import calculate_streak, get_ladder_levels

router = APIRouter()


@router.get("/summary", response_model=ProgressSummaryResponse)
async def progress_summary(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    return await progress_service.get_progress_summary(db, current_user)


@router.get("/attention-history", response_model=list[AttentionHistoryPoint])
async def attention_history(
    period: Literal["week", "month", "3months"] = Query("week"),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    return await progress_service.get_attention_history(db, current_user.id, period)


@router.get("/streak", response_model=StreakResponse)
async def streak(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    from sqlalchemy import select
    from app.models.attention_score import AttentionScore
    result = await db.execute(
        select(AttentionScore.calculation_date)
        .where(AttentionScore.user_id == current_user.id, AttentionScore.total_score > 0)
    )
    dates = [str(row[0]) for row in result.all()]
    return calculate_streak(dates)


@router.get("/ladder")
async def ladder(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    from sqlalchemy import select
    from app.models.attention_score import AttentionScore
    from datetime import date
    result = await db.execute(
        select(AttentionScore).where(
            AttentionScore.user_id == current_user.id,
            AttentionScore.calculation_date == date.today(),
        )
    )
    score_row = result.scalar_one_or_none()
    current_score = score_row.total_score if score_row else 0
    return get_ladder_levels(current_score)
