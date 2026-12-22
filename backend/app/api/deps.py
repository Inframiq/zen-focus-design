import uuid
from fastapi import APIRouter, Depends, HTTPException, status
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
from app.schemas.user import UserResponse, UpdateUserRequest

security = HTTPBearer()
router = APIRouter()

DEFAULT_HABITS = [
    {"name": "Reading",    "icon": "book",     "description": "Read for 20+ minutes"},
    {"name": "Exercise",   "icon": "dumbbell", "description": "Physical movement"},
    {"name": "Meditation", "icon": "brain",    "description": "Mindfulness practice"},
    {"name": "Journaling", "icon": "pen",      "description": "Reflect on the day"},
]


async def _get_or_create_profile(
    db: AsyncSession,
    supabase_uid: str,
    email: str,
    display_name: str | None = None,
) -> User:
    """
    Returns existing profile or creates one the first time a Supabase user
    hits any authenticated endpoint. Seeds habits + free subscription.
    """
    uid = uuid.UUID(supabase_uid)
    result = await db.execute(select(User).where(User.id == uid))
    user = result.scalar_one_or_none()
    if user:
        return user

    # First request for this Supabase user — create profile
    user = User(
        id=uid,
        email=email,
        display_name=display_name or email.split("@")[0],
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
        payload = decode_supabase_token(token)
        supabase_uid: str = payload.get("sub", "")
        email: str = payload.get("email", "")
        user_meta: dict = payload.get("user_metadata") or {}
        display_name: str | None = (
            user_meta.get("display_name")
            or user_meta.get("full_name")
            or user_meta.get("name")
        )
        if not supabase_uid:
            raise credentials_exc
    except JWTError:
        raise credentials_exc

    return await _get_or_create_profile(db, supabase_uid, email, display_name)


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
    for field, value in body.model_dump(exclude_none=True).items():
        setattr(current_user, field, value)
    await db.commit()
    await db.refresh(current_user)
    return current_user


@router.delete("/me", status_code=204)
async def delete_me(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    import logging
    logger = logging.getLogger(__name__)

    user_id = str(current_user.id)

    # Delete from Supabase Auth FIRST — this is what prevents re-signup with the same email.
    # If this fails, abort so the user can retry; don't leave a Supabase ghost account.
    try:
        from app.core.supabase import supabase_client
        supabase_client.auth.admin.delete_user(user_id)
    except Exception as e:
        logger.error(f"Failed to delete Supabase auth user {user_id}: {e}")
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="Could not remove account from auth provider. Please try again.",
        )

    # Supabase deletion succeeded — now remove from local DB
    await db.delete(current_user)
    await db.commit()
