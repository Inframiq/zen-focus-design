import uuid
from datetime import datetime, timedelta, timezone

from fastapi import HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
import aioredis

from app.models.subscription import Subscription
from app.core.features import FREE_AI_DAILY_LIMIT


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


async def subscribe(
    db: AsyncSession,
    user_id: uuid.UUID,
    plan_type: str,
    payment_provider: str | None,
    payment_provider_id: str | None,
) -> Subscription:
    result = await db.execute(select(Subscription).where(Subscription.user_id == user_id))
    sub = result.scalar_one_or_none()

    # Calculate end_date based on plan
    now = datetime.now(timezone.utc)
    if plan_type == "pro_monthly":
        end_date = now + timedelta(days=30)
    elif plan_type == "pro_annual":
        end_date = now + timedelta(days=365)
    else:
        raise HTTPException(status_code=400, detail="Invalid plan type")

    if sub:
        sub.plan_type = plan_type
        sub.status = "active"
        sub.start_date = now
        sub.end_date = end_date
        sub.cancelled_at = None
        sub.payment_provider = payment_provider
        sub.payment_provider_id = payment_provider_id
    else:
        sub = Subscription(
            user_id=user_id,
            plan_type=plan_type,
            status="active",
            start_date=now,
            end_date=end_date,
            payment_provider=payment_provider,
            payment_provider_id=payment_provider_id,
        )
        db.add(sub)

    await db.commit()
    await db.refresh(sub)
    return sub


async def cancel_subscription(db: AsyncSession, user_id: uuid.UUID) -> Subscription:
    result = await db.execute(select(Subscription).where(Subscription.user_id == user_id))
    sub = result.scalar_one_or_none()

    if not sub or not sub.is_pro:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="No active Pro subscription to cancel")

    # Cancel at period end — status stays active until end_date passes
    sub.status = "cancelled"
    sub.cancelled_at = datetime.now(timezone.utc)
    await db.commit()
    await db.refresh(sub)
    return sub


async def get_ai_usage_today(user_id: uuid.UUID, redis: aioredis.Redis) -> int:
    """Returns number of AI messages sent today."""
    from datetime import date
    today = date.today().isoformat()
    key = f"ai_daily_messages:{user_id}:{today}"
    raw = await redis.get(key)
    return int(raw) if raw else 0


async def build_subscription_response(
    sub: Subscription | None,
    user_id: uuid.UUID,
    redis: aioredis.Redis,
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
