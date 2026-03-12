import uuid
from datetime import datetime, timezone

from fastapi import HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func

from app.models.focus_session import FocusSession


async def get_active_session(db: AsyncSession, user_id: uuid.UUID) -> FocusSession | None:
    result = await db.execute(
        select(FocusSession)
        .where(FocusSession.user_id == user_id, FocusSession.status == "active")
    )
    return result.scalar_one_or_none()


async def start_session(db: AsyncSession, user_id: uuid.UUID, planned_duration: int) -> FocusSession:
    existing = await get_active_session(db, user_id)
    if existing:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Active session already exists")

    session = FocusSession(user_id=user_id, planned_duration=planned_duration)
    db.add(session)
    await db.commit()
    await db.refresh(session)
    return session


async def end_session(db: AsyncSession, user_id: uuid.UUID, session_id: uuid.UUID, end_status: str) -> FocusSession:
    result = await db.execute(
        select(FocusSession).where(FocusSession.id == session_id, FocusSession.user_id == user_id)
    )
    session = result.scalar_one_or_none()
    if not session:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Session not found")
    if session.status != "active":
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Session is not active")

    session.status = end_status
    session.ended_at = datetime.now(timezone.utc)
    session.actual_duration = int((session.ended_at - session.started_at).total_seconds() / 60)
    await db.commit()
    await db.refresh(session)
    return session


async def log_distraction(db: AsyncSession, user_id: uuid.UUID, session_id: uuid.UUID) -> FocusSession:
    result = await db.execute(
        select(FocusSession).where(FocusSession.id == session_id, FocusSession.user_id == user_id)
    )
    session = result.scalar_one_or_none()
    if not session or session.status != "active":
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Active session not found")

    session.distraction_count += 1
    await db.commit()
    await db.refresh(session)
    return session


async def get_session_history(db: AsyncSession, user_id: uuid.UUID, page: int, page_size: int) -> tuple[list, int]:
    offset = (page - 1) * page_size
    result = await db.execute(
        select(FocusSession)
        .where(FocusSession.user_id == user_id)
        .order_by(FocusSession.started_at.desc())
        .offset(offset)
        .limit(page_size)
    )
    sessions = result.scalars().all()

    count_result = await db.execute(
        select(func.count()).where(FocusSession.user_id == user_id)
    )
    total = count_result.scalar_one()
    return sessions, total
