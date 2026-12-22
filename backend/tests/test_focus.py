from datetime import datetime, timezone
from unittest.mock import AsyncMock, patch


async def start(client, auth):
    return await client.post("/focus/start", json={"planned_duration": 25}, headers=auth)


async def test_start_session(client, auth):
    resp = await start(client, auth)
    assert resp.status_code == 201
    assert resp.json()["status"] == "active"


async def test_start_duplicate_session(client, auth):
    await start(client, auth)
    assert (await start(client, auth)).status_code == 409


async def test_end_session_works_without_a_task_queue(client, auth):
    session_id = (await start(client, auth)).json()["id"]
    resp = await client.post("/focus/end", json={"session_id": session_id}, headers=auth)
    assert resp.status_code == 200
    assert resp.json()["status"] == "completed"


async def test_log_distraction(client, auth):
    session_id = (await start(client, auth)).json()["id"]
    resp = await client.post("/focus/distraction", json={"session_id": session_id}, headers=auth)
    assert resp.json()["distraction_count"] == 1


async def test_get_active_session(client, auth):
    await start(client, auth)
    resp = await client.get("/focus/active", headers=auth)
    assert resp.json()["status"] == "active"


async def test_logged_session_appears_in_summary(client, auth):
    resp = await client.post("/focus/sessions", json={"duration_minutes": 25}, headers=auth)
    assert resp.status_code == 201
    summary = (await client.get("/progress/summary", headers=auth)).json()
    assert summary["focus_minutes_today"] == 25
    assert summary["focus_sessions_today"] == 1


async def test_negative_session_length_is_rejected(client, auth):
    resp = await client.post("/focus/sessions", json={"duration_minutes": -5}, headers=auth)
    assert resp.status_code == 422


async def test_unlock_reason_is_judged_outside_production(client, auth):
    """APP_ENV is not 'production' here; the monk must still be asked."""
    with patch(
        "app.agents.base_agent.BaseAgent.complete",
        AsyncMock(return_value='{"approved": false, "message": "Stay."}'),
    ):
        resp = await client.post("/focus/lock/validate-unlock", json={"reason": "bored"}, headers=auth)
    assert resp.json() == {"approved": False, "message": "Stay."}


def test_local_day_bounds_follow_the_users_timezone():
    from app.utils.timezone import local_day_bounds

    start_utc, end_utc = local_day_bounds("Asia/Kolkata", datetime(2026, 3, 2).date())
    assert start_utc == datetime(2026, 3, 1, 18, 30, tzinfo=timezone.utc)
    assert end_utc == datetime(2026, 3, 2, 18, 30, tzinfo=timezone.utc)
