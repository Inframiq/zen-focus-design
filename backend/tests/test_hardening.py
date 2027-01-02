"""Bad input, races, deleted accounts and outages. Found in the January 2027 audit."""
import asyncio
import uuid
from datetime import datetime, timedelta, timezone
from unittest.mock import AsyncMock, MagicMock, patch

import pytest
from redis.exceptions import ConnectionError as RedisDown
from sqlalchemy import text

from tests.conftest import make_token

COMPLETE = "app.agents.base_agent.BaseAgent.complete"


def bearer(*args, **kwargs):
    return {"Authorization": f"Bearer {make_token(*args, **kwargs)}"}


async def lock(client, auth, **extra):
    return await client.post("/focus/lock", json={"apps": ["a"], "duration_minutes": 30, **extra}, headers=auth)


# ── Locks ────────────────────────────────────────────────────────────────────

async def test_a_long_reason_still_unlocks(client, auth):
    await lock(client, auth)
    resp = await client.request("DELETE", "/focus/lock/active", json={"reason": "x" * 900}, headers=auth)
    assert resp.status_code == 200
    assert (await client.get("/focus/lock/active", headers=auth)).json() is None


async def test_a_long_reason_is_still_judged(client, auth):
    with patch(COMPLETE, AsyncMock(return_value='{"approved": true, "message": "Go."}')) as complete:
        resp = await client.post("/focus/lock/validate-unlock", json={"reason": "x" * 5000}, headers=auth)
    assert resp.json()["approved"] is True
    assert len(complete.await_args.args[0][0]["content"]) < 1500


async def test_only_a_real_yes_unlocks(client, auth):
    with patch(COMPLETE, AsyncMock(return_value='{"approved": "false", "message": "Stay."}')):
        resp = await client.post("/focus/lock/validate-unlock", json={"reason": "bored"}, headers=auth)
    assert resp.json()["approved"] is False


async def test_unlock_requests_have_a_daily_cap(client, auth):
    with patch(COMPLETE, AsyncMock(return_value='{"approved": false, "message": "Stay."}')) as complete:
        for _ in range(60):
            client._transport.app.state.limiter.reset()
            resp = await client.post("/focus/lock/validate-unlock", json={"reason": "bored"}, headers=auth)
            assert resp.status_code == 200
    assert complete.await_count == 50


@pytest.mark.parametrize("apps", [[], ["a"] * 500, ["a" * 3000]])
async def test_impossible_app_lists_are_refused(client, auth, apps):
    assert (await lock(client, auth, apps=apps)).status_code == 422


async def test_two_locks_at_once_leave_one_active(client, auth, db):
    await client.get("/users/me", headers=auth)
    await asyncio.gather(*(lock(client, auth) for _ in range(5)))
    active = await db.scalar(text("SELECT count(*) FROM focus_locks WHERE NOT unlocked_early"))
    assert active == 1


# ── Focus sessions ───────────────────────────────────────────────────────────

async def test_one_session_sent_many_times_at_once_counts_once(client, auth):
    await client.get("/users/me", headers=auth)
    body = {"duration_minutes": 25, "ended_at": datetime.now(timezone.utc).isoformat()}
    await asyncio.gather(*(client.post("/focus/sessions", json=body, headers=auth) for _ in range(5)))
    assert (await client.get("/progress/summary", headers=auth)).json()["focus_sessions_today"] == 1


async def test_a_late_session_repairs_that_days_score_and_the_streak(client, auth):
    for days in (0, 1):
        ended = (datetime.now(timezone.utc) - timedelta(days=days)).isoformat()
        await client.post("/focus/sessions", json={"duration_minutes": 1, "ended_at": ended}, headers=auth)
    summary = (await client.get("/progress/summary", headers=auth)).json()
    assert summary["current_streak"] == 2
    assert summary["weekly_focus_minutes"] == 2


async def test_a_session_over_midnight_counts_on_the_day_it_finished(client, auth):
    now = datetime.now(timezone.utc)
    since_midnight = now.hour * 60 + now.minute
    minutes = since_midnight + 5
    await client.post("/focus/sessions", json={"duration_minutes": min(minutes, 1440)}, headers=auth)
    assert (await client.get("/progress/summary", headers=auth)).json()["focus_sessions_today"] == 1


@pytest.mark.parametrize("ended_at", ["0001-01-01T00:00:00Z", "1999-01-01T00:00:00Z"])
async def test_impossible_end_times_are_refused(client, auth, ended_at):
    resp = await client.post("/focus/sessions", json={"duration_minutes": 25, "ended_at": ended_at}, headers=auth)
    assert resp.status_code == 422


# ── Accounts ─────────────────────────────────────────────────────────────────

def not_found(*_):
    from gotrue.errors import AuthApiError
    raise AuthApiError("User not found", 404, "user_not_found")


async def test_a_deleted_account_does_not_come_back(client, auth, db, supabase_admin):
    await client.get("/users/me", headers=auth)
    assert (await client.delete("/users/me", headers=auth)).status_code == 204
    supabase_admin.get_user_by_id.side_effect = not_found
    assert (await client.get("/users/me", headers=auth)).status_code == 401
    assert await db.scalar(text("SELECT count(*) FROM users")) == 0


async def test_sign_up_works_while_supabase_cannot_be_asked(client, auth, supabase_admin):
    supabase_admin.get_user_by_id.side_effect = OSError("down")
    assert (await client.get("/users/me", headers=auth)).status_code == 200


async def test_signing_up_again_with_a_removed_accounts_email(client, db, supabase_admin):
    old, new = uuid.uuid4(), uuid.uuid4()
    await client.get("/users/me", headers=bearer(old, "same@example.com"))
    supabase_admin.get_user_by_id.side_effect = lambda uid: not_found() if uid == str(old) else MagicMock()
    resp = await client.get("/users/me", headers=bearer(new, "same@example.com"))
    assert resp.status_code == 200
    assert resp.json()["id"] == str(new)


async def test_an_email_still_used_by_a_live_account_takes_nothing_over(client, db, supabase_admin):
    old, new = uuid.uuid4(), uuid.uuid4()
    supabase_admin.get_user_by_id.return_value.user.email = "same@example.com"
    await client.get("/users/me", headers=bearer(old, "same@example.com"))
    resp = await client.get("/users/me", headers=bearer(new, "same@example.com"))
    assert resp.status_code == 409
    assert await db.scalar(text("SELECT id FROM users")) == old


async def test_an_email_given_up_by_another_account_can_be_used(client, db, supabase_admin):
    old, new = uuid.uuid4(), uuid.uuid4()
    await client.get("/users/me", headers=bearer(old, "first@example.com"))
    supabase_admin.get_user_by_id.return_value.user.email = "moved@example.com"
    resp = await client.get("/users/me", headers=bearer(new, "first@example.com"))
    assert resp.status_code == 200
    assert await db.scalar(text("SELECT email FROM users WHERE id = :id"), {"id": old}) == "moved@example.com"


async def test_an_optional_answer_can_be_cleared(client, auth):
    await client.put("/users/me", json={"occupation": "Monk", "display_name": "Ada"}, headers=auth)
    body = (await client.put("/users/me", json={"occupation": None, "display_name": None}, headers=auth)).json()
    assert body["occupation"] is None
    assert body["display_name"] == "Ada"


async def test_deleting_again_after_a_half_finished_deletion_erases_the_data(client, auth, db, supabase_admin):
    await client.get("/users/me", headers=auth)
    supabase_admin.delete_user.side_effect = not_found
    assert (await client.delete("/users/me", headers=auth)).status_code == 204
    assert await db.scalar(text("SELECT count(*) FROM users")) == 0


async def test_a_very_long_name_does_not_break_the_account(client, user_id):
    resp = await client.get("/users/me", headers=bearer(user_id, "me@example.com", full_name="n" * 300))
    assert resp.status_code == 200


@pytest.mark.parametrize("sub,email", [("not-a-uuid", "a@example.com"), (str(uuid.uuid4()), "")])
async def test_unusable_tokens_are_refused(client, sub, email):
    assert (await client.get("/users/me", headers=bearer(sub, email))).status_code == 401


def test_new_signing_keys_are_picked_up():
    from app.core import security

    def reply(kid):
        r = MagicMock()
        r.json.return_value = {"keys": [{"kid": kid}]}
        return r

    with patch.object(security, "_jwks_cache", []), patch.object(security, "_jwks_fetched_at", 0.0), \
         patch.object(security.httpx, "get", side_effect=[reply("old"), reply("new")]) as get, \
         patch.object(security.time, "monotonic", side_effect=lambda: clock[0]):
        clock = [1000.0]
        assert security._keys_for("old") == [{"kid": "old"}]
        security._keys_for("made-up")  # too soon: a forged token can't make us fetch every time
        assert get.call_count == 1
        clock[0] += 61
        assert security._keys_for("new") == [{"kid": "new"}]


# ── Bad values ───────────────────────────────────────────────────────────────

@pytest.mark.parametrize("field,value", [
    ("display_name", "x" * 101), ("display_name", "  "), ("gender", "x" * 21), ("occupation", "x" * 101),
    ("work_start_time", "9"), ("work_start_time", "25:00"), ("work_end_time", "nine o'clock"),
    ("age", 12), ("age", 10**12), ("daily_focus_goal", 0), ("daily_focus_goal", 25), ("fcm_token", "x" * 501),
    ("occupation", "nul\x00"),
])
async def test_bad_profile_values_are_refused(client, auth, field, value):
    assert (await client.put("/users/me", json={field: value}, headers=auth)).status_code == 422


@pytest.mark.parametrize("method,path,body", [
    ("POST", "/habits", {"name": "x" * 101}),
    ("POST", "/habits", {"name": "ok", "description": "x" * 501}),
    ("POST", "/ai/report", {"source": "coach", "reason": "other", "content": "nul\x00"}),
    ("PUT", "/habits/sync", {"habits": [{"client_id": "1", "name": "nul\x00", "done": False}]}),
    ("PUT", "/notifications/preferences", {"morning_time": "seven o'clock"}),
    ("POST", "/notifications/token", {"fcm_token": "x" * 501}),
    ("POST", "/reflections", {"reflection_date": "2026-01-01", "mood_score": 3, "energy_level": 3, "wins": "x" * 5000}),
    ("POST", "/usage/report", {"platform": "android", "reported_at": "2026-01-01T00:00:00Z",
                               "apps": [{"package_name": "x" * 300, "app_label": "a", "foreground_minutes": 1, "is_social": True}]}),
])
async def test_bad_values_are_refused_not_crashed_on(client, auth, method, path, body):
    assert (await client.request(method, path, json=body, headers=auth)).status_code == 422


# ── AI limits ────────────────────────────────────────────────────────────────

async def test_parallel_messages_cannot_pass_the_daily_limit(client, auth):
    await client.get("/users/me", headers=auth)

    async def slow(*_):
        await asyncio.sleep(0.2)
        return "ok"

    with patch(COMPLETE, slow):
        replies = await asyncio.gather(
            *(client.post("/ai/coach", json={"message": "hi"}, headers=auth) for _ in range(6))
        )
    assert sorted(r.status_code for r in replies) == [200] * 3 + [429] * 3


async def test_reflections_have_a_daily_ai_cap(client, auth):
    with patch(COMPLETE, AsyncMock(return_value="ok")) as complete:
        for day in range(1, 9):
            resp = await client.post("/reflections", headers=auth, json={
                "reflection_date": f"2026-01-{day:02}", "mood_score": 3, "energy_level": 3})
            assert resp.status_code == 201
    assert complete.await_count == 5


async def test_a_broken_intervention_reply_is_ignored(client, auth):
    with patch("app.agents.intervention_agent.InterventionAgent.decide", AsyncMock(return_value={"should_intervene": True})):
        resp = await client.post("/usage/report", headers=auth, json={
            "platform": "android", "reported_at": "2026-01-01T00:00:00Z"})
    assert resp.status_code == 200
    assert resp.json()["intervention"]["should_intervene"] is False


# ── Public routes and outages ────────────────────────────────────────────────

async def test_made_up_tokens_do_not_escape_the_public_limits(client):
    codes = []
    for _ in range(61):
        resp = await client.post("/client-errors", json={"tag": "t", "message": "m"}, headers=bearer())
        codes.append(resp.status_code)
    assert codes[-1] == 429


async def test_public_limits_count_each_visitor_separately(client):
    async def send(ip):
        return (await client.post(
            "/client-errors", json={"tag": "t", "message": "m"}, headers={"CF-Connecting-IP": ip}
        )).status_code

    for _ in range(60):
        await send("203.0.113.1")
    assert await send("203.0.113.1") == 429
    assert await send("203.0.113.2") == 204


async def test_redis_being_down_is_a_503(client, auth, redis):
    redis.get = redis.incr = AsyncMock(side_effect=RedisDown("down"))
    assert (await client.get("/subscriptions/me", headers=auth)).status_code == 503
    assert (await client.post("/ai/coach", json={"message": "hi"}, headers=auth)).status_code == 503


def test_the_api_description_is_private_in_production():
    import os
    import subprocess
    import sys

    out = subprocess.run(
        [sys.executable, "-c", "from main import app; print(app.openapi_url)"],
        env={**os.environ, "APP_ENV": "production"}, capture_output=True, text=True,
    )
    assert out.stdout.strip() == "None", out.stderr
