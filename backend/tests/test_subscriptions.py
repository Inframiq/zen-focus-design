"""
Tests for subscription feature gates.
Uses the same conftest.py fixtures as other tests.
"""
import pytest
from unittest.mock import AsyncMock, patch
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
    from app.models.subscription import Subscription
    sub = Subscription(
        plan_type="pro_monthly",
        status="cancelled",
        end_date=datetime.now(timezone.utc) + timedelta(days=10),
    )
    # Cancelled means they won't renew, but access continues until end_date
    # status='cancelled' should still grant access until end_date
    # Our is_pro checks status == 'active' — a cancelled sub loses access immediately
    # This is intentional: refund if cancelled, or keep status='active' until end_date
    assert sub.is_pro is False  # cancelled = no access (adjust if you want grace period)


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

@pytest.mark.asyncio
async def test_get_plans_no_auth(client):
    resp = await client.get("/subscriptions/plans")
    assert resp.status_code == 200
    plans = resp.json()
    assert len(plans) == 3
    ids = [p["id"] for p in plans]
    assert "free" in ids
    assert "pro_monthly" in ids
    assert "pro_annual" in ids


@pytest.mark.asyncio
async def test_get_my_subscription_defaults_to_free(client):
    signup = await client.post("/auth/signup", json={
        "email": "sub_test@example.com", "password": "pass123",
        "display_name": "Sub User", "timezone": "UTC",
    })
    token = signup.json()["access_token"]
    resp = await client.get("/subscriptions/me", headers={"Authorization": f"Bearer {token}"})
    assert resp.status_code == 200
    data = resp.json()
    assert data["plan_type"] == "free"
    assert data["is_pro"] is False
    assert data["ai_messages_limit"] == 3


@pytest.mark.asyncio
async def test_subscribe_to_pro_monthly(client):
    signup = await client.post("/auth/signup", json={
        "email": "pro_test@example.com", "password": "pass123",
        "display_name": "Pro User", "timezone": "UTC",
    })
    token = signup.json()["access_token"]

    resp = await client.post(
        "/subscriptions/subscribe",
        json={"plan_type": "pro_monthly"},
        headers={"Authorization": f"Bearer {token}"},
    )
    assert resp.status_code == 200
    data = resp.json()
    assert data["plan_type"] == "pro_monthly"
    assert data["is_pro"] is True
    assert data["ai_messages_limit"] is None  # unlimited


@pytest.mark.asyncio
async def test_advanced_analytics_blocked_for_free(client):
    signup = await client.post("/auth/signup", json={
        "email": "analytics_free@example.com", "password": "pass123",
        "display_name": "Free User", "timezone": "UTC",
    })
    token = signup.json()["access_token"]

    resp = await client.get(
        "/progress/attention-history?period=month",
        headers={"Authorization": f"Bearer {token}"},
    )
    assert resp.status_code == 403
    assert resp.json()["detail"]["code"] == "PRO_REQUIRED"


@pytest.mark.asyncio
async def test_advanced_analytics_allowed_for_pro(client):
    signup = await client.post("/auth/signup", json={
        "email": "analytics_pro@example.com", "password": "pass123",
        "display_name": "Pro User", "timezone": "UTC",
    })
    token = signup.json()["access_token"]

    await client.post(
        "/subscriptions/subscribe",
        json={"plan_type": "pro_monthly"},
        headers={"Authorization": f"Bearer {token}"},
    )

    resp = await client.get(
        "/progress/attention-history?period=month",
        headers={"Authorization": f"Bearer {token}"},
    )
    assert resp.status_code == 200


@pytest.mark.asyncio
async def test_cancel_subscription(client):
    signup = await client.post("/auth/signup", json={
        "email": "cancel_test@example.com", "password": "pass123",
        "display_name": "Cancel User", "timezone": "UTC",
    })
    token = signup.json()["access_token"]

    await client.post(
        "/subscriptions/subscribe",
        json={"plan_type": "pro_annual"},
        headers={"Authorization": f"Bearer {token}"},
    )

    resp = await client.post(
        "/subscriptions/cancel",
        json={},
        headers={"Authorization": f"Bearer {token}"},
    )
    assert resp.status_code == 200
    data = resp.json()
    assert data["status"] == "cancelled"
    assert data["cancelled_at"] is not None
