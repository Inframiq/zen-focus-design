from datetime import timedelta

from app.models.attention_score import AttentionScore
from app.utils.timezone import today_in_tz


async def test_idle_days_do_not_build_a_streak(client, auth):
    """An idle day still scores 20 for having no distractions; it isn't activity."""
    assert (await client.get("/progress/summary", headers=auth)).json()["current_streak"] == 0
    assert (await client.get("/progress/streak", headers=auth)).json()["current_streak"] == 0


async def test_focus_builds_a_streak(client, auth):
    await client.post("/focus/sessions", json={"duration_minutes": 10}, headers=auth)
    assert (await client.get("/progress/summary", headers=auth)).json()["current_streak"] == 1


async def test_summary_compares_with_yesterday(client, auth, db, user_id):
    await client.get("/users/me", headers=auth)
    yesterday = today_in_tz("UTC") - timedelta(days=1)
    db.add(AttentionScore(user_id=user_id, calculation_date=yesterday, total_score=50))
    await db.commit()
    summary = (await client.get("/progress/summary", headers=auth)).json()
    assert summary["score_delta"] == summary["today_score"] - 50
    assert summary["has_yesterday"] is True


async def test_summary_has_no_delta_without_yesterday(client, auth):
    summary = (await client.get("/progress/summary", headers=auth)).json()
    assert summary["score_delta"] == 0
    assert summary["has_yesterday"] is False


async def test_app_opens_reported_by_the_phone_lower_the_score(client, auth):
    before = (await client.get("/progress/summary", headers=auth)).json()["today_score"]
    resp = await client.put("/progress/distractions", json={"count": 3}, headers=auth)
    assert resp.status_code == 204
    # balanced mode: 2 points each. A later recalculation must not forget them.
    assert (await client.get("/progress/summary", headers=auth)).json()["today_score"] == before - 6
    assert (await client.get("/progress/summary", headers=auth)).json()["today_score"] == before - 6
