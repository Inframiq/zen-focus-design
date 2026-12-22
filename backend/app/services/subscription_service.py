import uuid
from datetime import datetime, timezone

from fastapi import HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from redis.asyncio import Redis

from app.models.subscription import Subscription
from app.core.features import FREE_AI_DAILY_LIMIT, ai_usage_key


async def get_or_create_free_subscription(db: AsyncSession, user_id: uuid.UUID) -> Subscription:
    """Returns existing subscription or creates a free one. Called on signup."""
    result = await db.execute(select(Subscription).where(Subscription.user_id == user_id))
    sub = result.scalar_one_or_none()
    if sub:
        return sub

    sub = Subscription(user_id=user_id, plan_type="free", status="active")
    db.add(sub)
    await db.commit()
    await db.refresh(sub)
    return sub


async def get_subscription(db: AsyncSession, user_id: uuid.UUID) -> Subscription | None:
    result = await db.execute(select(Subscription).where(Subscription.user_id == user_id))
    return result.scalar_one_or_none()


async def cancel_subscription(db: AsyncSession, user_id: uuid.UUID) -> Subscription:
    result = await db.execute(select(Subscription).where(Subscription.user_id == user_id))
    sub = result.scalar_one_or_none()

    if not sub or not sub.is_pro:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="No active Pro subscription to cancel")

    # Stops renewal. is_pro stays true until end_date passes.
    sub.status = "cancelled"
    sub.cancelled_at = datetime.now(timezone.utc)
    await db.commit()
    await db.refresh(sub)
    return sub


async def get_ai_usage_today(user_id: uuid.UUID, redis: Redis) -> int:
    """Returns number of AI messages sent today."""
    raw = await redis.get(ai_usage_key(user_id))
    return int(raw) if raw else 0


async def build_subscription_response(
    sub: Subscription | None,
    user_id: uuid.UUID,
    redis: Redis,
) -> dict:
    used = await get_ai_usage_today(user_id, redis)

    if sub is None:
        return {
            "id": None,
            "plan_type": "free",
            "status": "active",
            "is_pro": False,
            "start_date": datetime.now(timezone.utc),
            "end_date": None,
            "cancelled_at": None,
            "ai_messages_used_today": used,
            "ai_messages_limit": FREE_AI_DAILY_LIMIT,
        }

    return {
        "id": sub.id,
        "plan_type": sub.plan_type,
        "status": sub.status,
        "is_pro": sub.is_pro,
        "start_date": sub.start_date,
        "end_date": sub.end_date,
        "cancelled_at": sub.cancelled_at,
        "ai_messages_used_today": used,
        "ai_messages_limit": None if sub.is_pro else FREE_AI_DAILY_LIMIT,
    }
