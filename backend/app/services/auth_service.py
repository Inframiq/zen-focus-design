import uuid
from datetime import datetime, timedelta, timezone

from fastapi import HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select

from app.models.user import User
from app.models.habit import Habit
from app.models.refresh_token import RefreshToken
from app.models.notification_preferences import NotificationPreferences
from app.core.security import (
    hash_password, verify_password,
    create_access_token, create_refresh_token, hash_refresh_token,
)
from app.core.config import settings

DEFAULT_HABITS = [
    {"name": "Reading", "icon": "book", "description": "Read for 20+ minutes"},
    {"name": "Exercise", "icon": "dumbbell", "description": "Physical movement"},
    {"name": "Meditation", "icon": "brain", "description": "Mindfulness practice"},
    {"name": "Journaling", "icon": "pen", "description": "Reflect on the day"},
]


async def create_user(db: AsyncSession, email: str, password: str, display_name: str, tz: str) -> User:
    result = await db.execute(select(User).where(User.email == email))
    if result.scalar_one_or_none():
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Email already registered")

    user = User(
        email=email,
        hashed_password=hash_password(password),
        display_name=display_name,
        timezone=tz,
    )
    db.add(user)
    await db.flush()

    await seed_default_habits(db, user.id)
    db.add(NotificationPreferences(user_id=user.id))

    # Every new user starts on the Free plan
    from app.models.subscription import Subscription
    db.add(Subscription(user_id=user.id, plan_type="free", status="active"))

    await db.commit()
    await db.refresh(user)
    return user


async def seed_default_habits(db: AsyncSession, user_id: uuid.UUID):
    for h in DEFAULT_HABITS:
        db.add(Habit(user_id=user_id, **h))


async def authenticate_user(db: AsyncSession, email: str, password: str) -> User:
    result = await db.execute(select(User).where(User.email == email))
    user = result.scalar_one_or_none()
    if not user or not verify_password(password, user.hashed_password):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid credentials")
    return user


async def create_tokens(db: AsyncSession, user_id: uuid.UUID) -> dict:
    access_token, _ = create_access_token(str(user_id))
    raw_refresh, hashed_refresh = create_refresh_token()

    token = RefreshToken(
        user_id=user_id,
        token_hash=hashed_refresh,
        expires_at=datetime.now(timezone.utc) + timedelta(days=settings.REFRESH_TOKEN_EXPIRE_DAYS),
    )
    db.add(token)
    await db.commit()

    return {"access_token": access_token, "refresh_token": raw_refresh, "token_type": "bearer"}


async def rotate_refresh_token(db: AsyncSession, raw_token: str) -> dict:
    token_hash = hash_refresh_token(raw_token)
    result = await db.execute(select(RefreshToken).where(RefreshToken.token_hash == token_hash))
    token = result.scalar_one_or_none()

    if not token or token.revoked or token.expires_at < datetime.now(timezone.utc):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid refresh token")

    token.revoked = True
    await db.flush()

    return await create_tokens(db, token.user_id)


async def revoke_refresh_token(db: AsyncSession, raw_token: str):
    token_hash = hash_refresh_token(raw_token)
    result = await db.execute(select(RefreshToken).where(RefreshToken.token_hash == token_hash))
    token = result.scalar_one_or_none()
    if token:
        token.revoked = True
        await db.commit()


async def get_user_by_id(db: AsyncSession, user_id: uuid.UUID) -> User:
    result = await db.execute(select(User).where(User.id == user_id))
    user = result.scalar_one_or_none()
    if not user:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found")
    return user
