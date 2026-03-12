from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.api.deps import get_current_user
from app.models.user import User
from app.schemas.focus_lock import LockRequest, UnlockRequest, LockResponse, LockHistoryItem
from app.services import focus_lock_service

router = APIRouter()


@router.post("", response_model=LockResponse, status_code=201)
async def create_lock(
    body: LockRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """
    Activate a Focus Lock — blocks specified apps for the given duration.
    Called by Flutter when user confirms the lock (either from AI suggestion or manually).
    """
    lock = await focus_lock_service.create_lock(
        db, current_user.id, body.apps, body.duration_minutes
    )
    return focus_lock_service.build_lock_response(lock)


@router.get("/active", response_model=LockResponse | None)
async def get_active_lock(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """
    Returns the current active lock or null.
    Flutter polls this on startup to restore lock state after app restarts.
    """
    lock = await focus_lock_service.get_active_lock(db, current_user.id)
    if not lock:
        return None
    return focus_lock_service.build_lock_response(lock)


@router.delete("/active", response_model=LockResponse)
async def unlock_early(
    body: UnlockRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """
    Unlock early — requires a reason (adds friction by design).
    The reason is stored and surfaced to the user in their lock history.
    """
    lock = await focus_lock_service.unlock_early(db, current_user.id, body.reason)
    return focus_lock_service.build_lock_response(lock)


@router.get("/history", response_model=list[LockHistoryItem])
async def lock_history(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Past lock sessions — shows the user how often they've needed locking."""
    locks = await focus_lock_service.get_lock_history(db, current_user.id)
    return [focus_lock_service.build_lock_response(l) for l in locks]
