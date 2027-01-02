import logging
import uuid
from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.concurrency import run_in_threadpool
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from jose import JWTError
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError

from app.core.database import get_db
from app.core.security import decode_supabase_token
from app.models.user import User
from app.models.habit import Habit
from app.models.notification_preferences import NotificationPreferences
from app.models.subscription import Subscription
from app.services.account_service import delete_account
from app.schemas.user import UserResponse, UpdateUserRequest

logger = logging.getLogger(__name__)
security = HTTPBearer()
router = APIRouter()

DEFAULT_HABITS = [
    {"name": "Reading",    "icon": "book",     "description": "Read for 20+ minutes"},
    {"name": "Exercise",   "icon": "dumbbell", "description": "Physical movement"},
    {"name": "Meditation", "icon": "brain",    "description": "Mindfulness practice"},
    {"name": "Journaling", "icon": "pen",      "description": "Reflect on the day"},
]


async def _sign_in_exists(uid: uuid.UUID) -> bool:
    """False only when Supabase says so: a token keeps working for up to an hour after its account is deleted."""
    from app.core.supabase import find_auth_email
    try:
        return await find_auth_email(str(uid)) is not None
    except Exception:
        logger.exception("Could not check that a new user's sign-in exists")
        return True


async def _free_email(db: AsyncSession, uid: uuid.UUID, email: str) -> None:
    """Frees an email that an older profile holds, if that profile's sign-in no longer uses it."""
    from app.core.supabase import find_auth_email
    holder = (await db.execute(select(User).where(User.email == email, User.id != uid))).scalar_one_or_none()
    if holder is None:
        return
    in_use = HTTPException(status.HTTP_409_CONFLICT, "This email belongs to another account.")
    try:
        current = await find_auth_email(str(holder.id))
    except Exception:
        logger.exception("Could not check who uses an email now")
        raise in_use
    if current is None:
        await db.delete(holder)  # the sign-in is gone, so nobody can reach this profile
    elif current and current != email:
        holder.email = current
    else:
        raise in_use
    await db.flush()


async def _get_or_create_profile(
    db: AsyncSession,
    uid: uuid.UUID,
    email: str,
    display_name: str | None = None,
) -> User:
    """
    Returns existing profile or creates one the first time a Supabase user
    hits any authenticated endpoint. Seeds habits + free subscription.
    """
    result = await db.execute(select(User).where(User.id == uid))
    user = result.scalar_one_or_none()
    if user:
        return user

    # First request for this Supabase user — create profile
    if not await _sign_in_exists(uid):
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "This account was deleted.")
    await _free_email(db, uid, email)
    user = User(
        id=uid,
        email=email,
        display_name=(display_name or email.split("@")[0]).replace("\x00", "").strip()[:100] or "Friend",
    )
    db.add(user)
    try:
        await db.flush()
    except IntegrityError:
        # The app sends several requests at once after sign-up; another one won.
        await db.rollback()
        existing = (await db.execute(select(User).where(User.id == uid))).scalar_one_or_none()
        if existing is None:
            raise
        return existing

    for h in DEFAULT_HABITS:
        db.add(Habit(user_id=uid, **h))
    db.add(NotificationPreferences(user_id=uid))
    db.add(Subscription(user_id=uid, plan_type="free", status="active"))

    await db.commit()
    await db.refresh(user)
    return user


async def get_current_user(
    credentials: HTTPAuthorizationCredentials = Depends(security),
    db: AsyncSession = Depends(get_db),
) -> User:
    """
    Verify Supabase-issued JWT then return (or auto-create) the user profile.
    Supabase manages token expiry — no Redis denylist needed here.
    """
    token = credentials.credentials
    credentials_exc = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Invalid or expired Supabase token",
        headers={"WWW-Authenticate": "Bearer"},
    )

    try:
        # In a thread: it may have to fetch Supabase's keys
        payload = await run_in_threadpool(decode_supabase_token, token)
        uid = uuid.UUID(str(payload.get("sub")))
        email: str = payload.get("email") or ""
        user_meta: dict = payload.get("user_metadata") or {}
        display_name: str | None = (
            user_meta.get("display_name")
            or user_meta.get("full_name")
            or user_meta.get("name")
        )
    except (JWTError, ValueError):
        raise credentials_exc
    if not email:
        raise credentials_exc

    return await _get_or_create_profile(db, uid, email, display_name)


# ── /users routes ─────────────────────────────────────────────────────────────

@router.get("/me", response_model=UserResponse)
async def get_me(current_user: User = Depends(get_current_user)):
    return current_user


@router.put("/me", response_model=UserResponse)
async def update_me(
    body: UpdateUserRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    for field, value in body.model_dump(exclude_unset=True).items():
        # null empties an optional answer, and is ignored for the rest
        if value is not None or User.__table__.c[field].nullable:
            setattr(current_user, field, value)
    await db.commit()
    await db.refresh(current_user)
    return current_user


@router.delete("/me", status_code=204)
async def delete_me(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    await delete_account(db, current_user.id)
