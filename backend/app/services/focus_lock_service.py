import uuid
import json
from datetime import datetime, timedelta, timezone

from fastapi import HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select

from app.models.focus_lock import FocusLock


async def get_active_lock(db: AsyncSession, user_id: uuid.UUID) -> FocusLock | None:
    """Returns the current active lock for a user, or None."""
    result = await db.execute(
        select(FocusLock)
        .where(FocusLock.user_id == user_id, FocusLock.unlocked_early == False)
        .order_by(FocusLock.created_at.desc())
        .limit(1)
    )
    lock = result.scalar_one_or_none()
    if lock and not lock.is_active:
        return None
    return lock


async def create_lock(
    db: AsyncSession,
    user_id: uuid.UUID,
    apps: list[str],
    duration_minutes: int,
) -> FocusLock:
    # Cancel any existing active lock first
    existing = await get_active_lock(db, user_id)
    if existing:
        existing.unlocked_early = True
        existing.unlock_reason = "Replaced by new lock"
        await db.flush()

    now = datetime.now(timezone.utc)
    lock = FocusLock(
        user_id=user_id,
        locked_apps=json.dumps(apps),
        duration_minutes=duration_minutes,
        started_at=now,
        ends_at=now + timedelta(minutes=duration_minutes),
    )
    db.add(lock)
    await db.commit()
    await db.refresh(lock)
    return lock


async def unlock_early(
    db: AsyncSession,
    user_id: uuid.UUID,
    reason: str | None,
) -> FocusLock:
    lock = await get_active_lock(db, user_id)
    if not lock:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="No active lock to unlock"
        )
    lock.unlocked_early = True
    lock.unlock_reason = reason
    await db.commit()
    await db.refresh(lock)
    return lock


async def get_lock_history(
    db: AsyncSession,
    user_id: uuid.UUID,
    limit: int = 20,
) -> list[FocusLock]:
    result = await db.execute(
        select(FocusLock)
        .where(FocusLock.user_id == user_id)
        .order_by(FocusLock.created_at.desc())
        .limit(limit)
    )
    return result.scalars().all()


def build_lock_response(lock: FocusLock) -> dict:
    return {
        "id": lock.id,
        "locked_apps": lock.apps_list(),
        "duration_minutes": lock.duration_minutes,
        "started_at": lock.started_at,
        "ends_at": lock.ends_at,
        "is_active": lock.is_active,
        "time_remaining_seconds": lock.time_remaining_seconds,
        "unlocked_early": lock.unlocked_early,
        "unlock_reason": lock.unlock_reason,
    }
