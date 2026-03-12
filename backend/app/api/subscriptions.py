from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession
import aioredis

from app.core.database import get_db
from app.core.redis import get_redis
from app.core.features import PLANS, get_subscription
from app.api.deps import get_current_user
from app.models.user import User
from app.models.subscription import Subscription
from app.schemas.subscription import (
    PlanResponse, SubscriptionResponse, SubscribeRequest, CancelRequest
)
from app.services import subscription_service

router = APIRouter()


@router.get("/plans", response_model=list[PlanResponse])
async def list_plans():
    """Public — no auth required. Returns all available plans."""
    return list(PLANS.values())


@router.get("/me", response_model=SubscriptionResponse)
async def get_my_subscription(
    current_user: User = Depends(get_current_user),
    sub: Subscription | None = Depends(get_subscription),
    db: AsyncSession = Depends(get_db),
    redis: aioredis.Redis = Depends(get_redis),
):
    data = await subscription_service.build_subscription_response(sub, current_user.id, redis)
    return data


@router.post("/subscribe", response_model=SubscriptionResponse)
async def subscribe(
    body: SubscribeRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
    redis: aioredis.Redis = Depends(get_redis),
):
    """
    Activate a Pro subscription for the current user.

    In production this endpoint is called AFTER your payment provider confirms
    the charge (Stripe webhook / Apple IAP receipt validation / Google Play).
    Pass the provider's subscription ID in payment_provider_id for reconciliation.
    """
    sub = await subscription_service.subscribe(
        db,
        current_user.id,
        body.plan_type,
        body.payment_provider,
        body.payment_provider_id,
    )
    data = await subscription_service.build_subscription_response(sub, current_user.id, redis)
    return data


@router.post("/cancel", response_model=SubscriptionResponse)
async def cancel_subscription(
    body: CancelRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
    redis: aioredis.Redis = Depends(get_redis),
):
    """
    Cancel at period end. The subscription remains active until end_date.
    The user keeps Pro access for the remainder of their billing period.
    """
    sub = await subscription_service.cancel_subscription(db, current_user.id)
    data = await subscription_service.build_subscription_response(sub, current_user.id, redis)
    return data


@router.post("/restore", response_model=SubscriptionResponse)
async def restore_subscription(
    current_user: User = Depends(get_current_user),
    sub: Subscription | None = Depends(get_subscription),
    db: AsyncSession = Depends(get_db),
    redis: aioredis.Redis = Depends(get_redis),
):
    """
    Re-activate a cancelled subscription before end_date passes.
    Used when a user cancels then changes their mind.
    """
    from fastapi import HTTPException, status as http_status
    from datetime import datetime, timezone

    if sub is None or sub.plan_type == "free":
        raise HTTPException(status_code=http_status.HTTP_400_BAD_REQUEST, detail="No Pro subscription to restore")

    if sub.end_date and sub.end_date < datetime.now(timezone.utc):
        raise HTTPException(status_code=http_status.HTTP_400_BAD_REQUEST, detail="Subscription has already expired")

    sub.status = "active"
    sub.cancelled_at = None
    await db.commit()
    await db.refresh(sub)

    data = await subscription_service.build_subscription_response(sub, current_user.id, redis)
    return data
