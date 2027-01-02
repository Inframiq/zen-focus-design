import logging
import uuid
from datetime import date, timedelta

from fastapi import HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func
from sqlalchemy.exc import IntegrityError

from app.models.reflection import Reflection
from app.agents.reflection_agent import ReflectionAgent

logger = logging.getLogger(__name__)


async def create_reflection(
    db: AsyncSession,
    user_id: uuid.UUID,
    reflection_date: date,
    mood_score: int,
    energy_level: int,
    wins: str | None,
    challenges: str | None,
    intentions: str | None,
    with_insight: bool = True,
) -> Reflection:
    result = await db.execute(
        select(Reflection).where(
            Reflection.user_id == user_id,
            Reflection.reflection_date == reflection_date,
        )
    )
    if result.scalar_one_or_none():
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Reflection already submitted for this date")

    reflection = Reflection(
        user_id=user_id,
        reflection_date=reflection_date,
        mood_score=mood_score,
        energy_level=energy_level,
        wins=wins,
        challenges=challenges,
        intentions=intentions,
    )
    db.add(reflection)
    try:
        await db.flush()
    except IntegrityError:
        await db.rollback()
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Reflection already submitted for this date")

    if not with_insight:
        await db.commit()
        await db.refresh(reflection)
        return reflection

    # Generate AI insight
    try:
        recent_result = await db.execute(
            select(Reflection).where(
                Reflection.user_id == user_id,
                Reflection.reflection_date >= reflection_date - timedelta(days=7),
                Reflection.reflection_date < reflection_date,
            ).order_by(Reflection.reflection_date)
        )
        recent = recent_result.scalars().all()

        agent = ReflectionAgent()
        today_data = {
            "mood_score": mood_score, "energy_level": energy_level,
            "wins": wins, "challenges": challenges, "intentions": intentions,
        }
        recent_data = [
            {"date": str(r.reflection_date), "mood": r.mood_score, "energy": r.energy_level,
             "wins": r.wins, "challenges": r.challenges}
            for r in recent
        ]
        insight = await agent.generate_insight(today_data, recent_data)
        reflection.ai_insight = insight
    except Exception:
        logger.exception("Reflection insight failed")

    await db.commit()
    await db.refresh(reflection)
    return reflection


async def get_reflections(db: AsyncSession, user_id: uuid.UUID, page: int, page_size: int) -> tuple[list, int]:
    offset = (page - 1) * page_size
    result = await db.execute(
        select(Reflection)
        .where(Reflection.user_id == user_id)
        .order_by(Reflection.reflection_date.desc())
        .offset(offset)
        .limit(page_size)
    )
    reflections = result.scalars().all()

    total = (await db.execute(select(func.count()).where(Reflection.user_id == user_id))).scalar_one()
    return reflections, total


async def get_reflection_by_date(db: AsyncSession, user_id: uuid.UUID, target_date: date) -> Reflection | None:
    result = await db.execute(
        select(Reflection).where(
            Reflection.user_id == user_id,
            Reflection.reflection_date == target_date,
        )
    )
    return result.scalar_one_or_none()
