"""
Tests for subscription feature gates.
Uses the same conftest.py fixtures as other tests.
"""
from datetime import datetime, timedelta, timezone


# ── Plan data tests ───────────────────────────────────────────────────────────

def test_all_plans_present():
    from app.core.features import PLANS
    assert set(PLANS.keys()) == {"free", "pro_monthly", "pro_annual"}


def test_free_plan_has_limit():
    from app.core.features import PLANS, FREE_AI_DAILY_LIMIT
    assert PLANS["free"]["ai_messages_per_day"] == FREE_AI_DAILY_LIMIT
    assert FREE_AI_DAILY_LIMIT == 3


def test_pro_plans_have_no_limit():
    from app.core.features import PLANS
    assert PLANS["pro_monthly"]["ai_messages_per_day"] is None
    assert PLANS["pro_annual"]["ai_messages_per_day"] is None


def test_pro_annual_costs_less_per_month():
    from app.core.features import PLANS
    monthly_annual_cost = PLANS["pro_annual"]["price_annual"] / 12
    assert monthly_annual_cost < PLANS["pro_monthly"]["price_monthly"]


def test_free_plan_gates_advanced_features():
    from app.core.features import PLANS
    free_features = {f["key"]: f["included"] for f in PLANS["free"]["features"]}
    assert free_features["unlimited_ai_coaching"] is False
    assert free_features["monk_mode"] is False
    assert free_features["advanced_analytics"] is False
    assert free_features["behavior_insights"] is False


def test_pro_plan_includes_all_features():
    from app.core.features import PLANS
    pro_features = {f["key"]: f["included"] for f in PLANS["pro_monthly"]["features"]}
    assert all(pro_features.values()), "All Pro features should be included"


# ── Subscription model tests ──────────────────────────────────────────────────

def test_free_subscription_is_not_pro():
    from app.models.subscription import Subscription
    sub = Subscription(plan_type="free", status="active")
    assert sub.is_pro is False


def test_active_pro_monthly_is_pro():
    from app.models.subscription import Subscription
    sub = Subscription(
        plan_type="pro_monthly",
        status="active",
        end_date=datetime.now(timezone.utc) + timedelta(days=30),
    )
    assert sub.is_pro is True


def test_cancelled_but_not_expired_is_still_pro():
    """Cancelling stops renewal; the period already paid for stays usable."""
    from app.models.subscription import Subscription
    sub = Subscription(
        plan_type="pro_monthly",
        status="cancelled",
        end_date=datetime.now(timezone.utc) + timedelta(days=10),
    )
    assert sub.is_pro is True


def test_cancelled_without_end_date_is_not_pro():
    from app.models.subscription import Subscription
    assert Subscription(plan_type="pro_monthly", status="cancelled").is_pro is False


def test_expired_pro_is_not_pro():
    from app.models.subscription import Subscription
    sub = Subscription(
        plan_type="pro_monthly",
        status="active",
        end_date=datetime.now(timezone.utc) - timedelta(days=1),  # yesterday
    )
    assert sub.is_pro is False


def test_pro_annual_is_pro():
    from app.models.subscription import Subscription
    sub = Subscription(
        plan_type="pro_annual",
        status="active",
        end_date=datetime.now(timezone.utc) + timedelta(days=365),
    )
    assert sub.is_pro is True


# ── API endpoint tests ────────────────────────────────────────────────────────

async def grant_pro(db, client, auth, user_id, **changes):
    """Give the user Pro the way a verified payment would: on the server."""
    from sqlalchemy import update
    from app.models.subscription import Subscription

    await client.get("/users/me", headers=auth)
    values = {
        "plan_type": "pro_monthly", "status": "active",
        "end_date": datetime.now(timezone.utc) + timedelta(days=30), **changes,
    }
    await db.execute(update(Subscription).where(Subscription.user_id == user_id).values(**values))
    await db.commit()


async def test_get_plans_no_auth(client):
    resp = await client.get("/subscriptions/plans")
    assert {p["id"] for p in resp.json()} == {"free", "pro_monthly", "pro_annual"}


async def test_get_my_subscription_defaults_to_free(client, auth):
    data = (await client.get("/subscriptions/me", headers=auth)).json()
    assert data["plan_type"] == "free"
    assert data["is_pro"] is False
    assert data["ai_messages_limit"] == 3


async def test_cannot_get_pro_without_a_verified_payment(client, auth):
    resp = await client.post(
        "/subscriptions/subscribe",
        json={"plan_type": "pro_monthly", "payment_provider": "stripe", "payment_provider_id": "made-up"},
        headers=auth,
    )
    assert resp.status_code == 501
    assert (await client.get("/subscriptions/me", headers=auth)).json()["is_pro"] is False


async def test_past_due_subscription_cannot_be_restored_for_free(client, auth, db, user_id):
    await grant_pro(db, client, auth, user_id, status="past_due")
    assert (await client.post("/subscriptions/restore", headers=auth)).status_code == 400


async def test_advanced_analytics_blocked_for_free(client, auth):
    resp = await client.get("/progress/attention-history?period=month", headers=auth)
    assert resp.status_code == 403
    assert resp.json()["detail"]["code"] == "PRO_REQUIRED"


async def test_advanced_analytics_allowed_for_pro(client, auth, db, user_id):
    await grant_pro(db, client, auth, user_id)
    resp = await client.get("/progress/attention-history?period=month", headers=auth)
    assert resp.status_code == 200


async def test_cancel_keeps_access_until_the_period_ends(client, auth, db, user_id):
    await grant_pro(db, client, auth, user_id)
    data = (await client.post("/subscriptions/cancel", json={}, headers=auth)).json()
    assert data["status"] == "cancelled"
    assert data["is_pro"] is True
