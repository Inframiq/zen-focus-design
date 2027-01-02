"""
Feature gate system for AI Monk subscription plans.

Usage in a route:
    from app.core.features import require_pro, get_subscription

    @router.get("/advanced")
    async def advanced_endpoint(
        current_user: User = Depends(require_pro),
    ): ...

    # Or soft-check (no 403, just pass sub info):
    @router.get("/summary")
    async def summary(
        sub: Subscription | None = Depends(get_subscription),
        current_user: User = Depends(get_current_user),
    ): ...
"""
from __future__ import annotations

from contextlib import asynccontextmanager
from datetime import datetime, timedelta, timezone

from fastapi import Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select

from redis.asyncio import Redis

from app.core.database import get_db
from app.core.redis import get_redis
from app.api.deps import get_current_user
from app.models.user import User
from app.models.subscription import Subscription


# ── Plan definitions ─────────────────────────────────────────────────────────

PLANS = {
    "free": {
        "id": "free",
        "name": "Free",
        "tagline": "Build Awareness",
        "description": "Start improving focus and build the habit of discipline.",
        "price_monthly": 0,
        "price_annual": 0,
        "ai_messages_per_day": 3,
        "features": [
            {"key": "daily_reflection",          "label": "Daily Monk Reflection",           "included": True},
            {"key": "basic_focus_sessions",      "label": "Basic Focus Sessions",             "included": True},
            {"key": "habit_tracking",            "label": "Habit Tracking (4 defaults)",      "included": True},
            {"key": "attention_score",           "label": "Attention Score",                  "included": True},
            {"key": "ai_coaching",               "label": "AI Coaching (3 messages/day)",     "included": True},
            {"key": "weekly_progress",           "label": "Weekly Progress Insights",         "included": True},
            {"key": "attention_ladder_basic",    "label": "Attention Ladder (Levels 1–3)",    "included": True},
            {"key": "unlimited_ai_coaching",     "label": "Unlimited AI Coaching",            "included": False},
            {"key": "monk_mode",                 "label": "Deep Focus Monk Mode",             "included": False},
            {"key": "advanced_analytics",        "label": "Advanced Progress Analytics",      "included": False},
            {"key": "behavior_insights",         "label": "Behavior Insights",                "included": False},
            {"key": "personalized_plan",         "label": "Personalized Discipline Plan",     "included": False},
            {"key": "attention_ladder_full",     "label": "Full Attention Ladder (All 5)",    "included": False},
            {"key": "voice_coaching",            "label": "Voice AI Coaching",                "included": False},
        ],
    },
    "pro_monthly": {
        "id": "pro_monthly",
        "name": "Pro Monthly",
        "tagline": "Train Your Attention",
        "description": "Achieve real behavioral change with deep focus training.",
        "price_monthly": 8,
        "price_annual": None,
        "ai_messages_per_day": None,  # unlimited
        "features": [
            {"key": "daily_reflection",          "label": "Daily Monk Reflection",           "included": True},
            {"key": "basic_focus_sessions",      "label": "Unlimited Focus Sessions",         "included": True},
            {"key": "habit_tracking",            "label": "Full Habit Tracking",              "included": True},
            {"key": "attention_score",           "label": "Attention Score",                  "included": True},
            {"key": "ai_coaching",               "label": "AI Coaching",                      "included": True},
            {"key": "weekly_progress",           "label": "Weekly Progress Insights",         "included": True},
            {"key": "attention_ladder_basic",    "label": "Attention Ladder",                 "included": True},
            {"key": "unlimited_ai_coaching",     "label": "Unlimited AI Coaching",            "included": True},
            {"key": "monk_mode",                 "label": "Deep Focus Monk Mode",             "included": True},
            {"key": "advanced_analytics",        "label": "Advanced Progress Analytics",      "included": True},
            {"key": "behavior_insights",         "label": "Behavior Insights",                "included": True},
            {"key": "personalized_plan",         "label": "Personalized Discipline Plan",     "included": True},
            {"key": "attention_ladder_full",     "label": "Full Attention Ladder (All 5)",    "included": True},
            {"key": "voice_coaching",            "label": "Voice AI Coaching",                "included": True},
        ],
    },
    "pro_annual": {
        "id": "pro_annual",
        "name": "Pro Annual",
        "tagline": "Train Your Attention",
        "description": "Achieve real behavioral change — best value at $5/month.",
        "price_monthly": None,
        "price_annual": 60,
        "ai_messages_per_day": None,
        "features": [],  # same as pro_monthly — populated below
    },
}

# Pro Annual has identical features to Pro Monthly
PLANS["pro_annual"]["features"] = PLANS["pro_monthly"]["features"]

FREE_AI_DAILY_LIMIT = 3


def ai_usage_key(user_id) -> str:
    """Redis key for a user's AI messages today. Resets at midnight UTC."""
    return f"ai_daily_messages:{user_id}:{datetime.now(timezone.utc).date().isoformat()}"


# ── Dependency helpers ────────────────────────────────────────────────────────

async def get_subscription(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> Subscription | None:
    """Returns the user's subscription row, or None if not found."""
    result = await db.execute(
        select(Subscription).where(Subscription.user_id == current_user.id)
    )
    return result.scalar_one_or_none()


async def require_pro(
    current_user: User = Depends(get_current_user),
    sub: Subscription | None = Depends(get_subscription),
) -> User:
    """Raises 403 if the user is not on an active Pro plan."""
    if sub is None or not sub.is_pro:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail={
                "code": "PRO_REQUIRED",
                "message": "This feature requires a Pro subscription.",
                "upgrade_hint": "Upgrade at /subscriptions/plans",
            },
        )
    return current_user


def _limit_reached(used: int) -> HTTPException:
    return HTTPException(
        status_code=status.HTTP_429_TOO_MANY_REQUESTS,
        detail={
            "code": "DAILY_LIMIT_REACHED",
            "message": f"You have used all {FREE_AI_DAILY_LIMIT} free AI messages for today.",
            "limit": FREE_AI_DAILY_LIMIT,
            "used": used,
            "resets": "midnight UTC",
            "upgrade_hint": "Upgrade to Pro for unlimited coaching.",
        },
    )


async def check_ai_message_limit(
    current_user: User = Depends(get_current_user),
    sub: Subscription | None = Depends(get_subscription),
    redis: Redis = Depends(get_redis),
) -> dict:
    """
    Returns {"is_pro": bool, "used": int, "limit": int | None}.
    Raises 429 if free user has hit the daily AI message cap.
    """
    if sub is not None and sub.is_pro:
        return {"is_pro": True, "used": 0, "limit": None}

    used = int(await redis.get(ai_usage_key(current_user.id)) or 0)
    if used >= FREE_AI_DAILY_LIMIT:
        raise _limit_reached(used)
    return {"is_pro": False, "used": used, "limit": FREE_AI_DAILY_LIMIT}


async def _count(redis: Redis, key: str) -> int:
    count = await redis.incr(key)
    if count == 1:
        # The key is per UTC day, so it is safe to drop a day later.
        await redis.expire(key, int(timedelta(days=1).total_seconds()))
    return count


@asynccontextmanager
async def ai_message(user_id, usage: dict, redis: Redis):
    """
    Wraps one AI reply. It is counted before the reply, so messages sent together can't
    pass the limit, and given back if the reply fails. Yields the count, None on Pro.
    """
    if usage["is_pro"]:
        yield None
        return
    key = ai_usage_key(user_id)
    used = await _count(redis, key)
    if used > FREE_AI_DAILY_LIMIT:
        await redis.decr(key)
        raise _limit_reached(FREE_AI_DAILY_LIMIT)
    try:
        yield used
    except Exception:
        await redis.decr(key)
        raise


async def within_daily_ai_budget(user_id, feature: str, limit: int, redis: Redis) -> bool:
    """Caps the AI calls that aren't coach messages, so one account can't run up the bill."""
    day = datetime.now(timezone.utc).date().isoformat()
    return await _count(redis, f"ai_budget:{feature}:{user_id}:{day}") <= limit
