import asyncio
import uuid
from unittest.mock import MagicMock, patch

from sqlalchemy import text

from tests.conftest import make_token


async def test_first_request_creates_profile(client, auth):
    resp = await client.get("/users/me", headers=auth)
    assert resp.status_code == 200
    assert resp.json()["email"] == "me@example.com"


async def test_bad_token_is_rejected(client):
    resp = await client.get("/users/me", headers={"Authorization": "Bearer nonsense"})
    assert resp.status_code == 401


async def test_parallel_first_requests_all_succeed(client):
    """The app fires several requests at once right after sign-up."""
    headers = {"Authorization": f"Bearer {make_token(uuid.uuid4(), 'burst@example.com')}"}
    responses = await asyncio.gather(*[client.get("/users/me", headers=headers) for _ in range(6)])
    assert [r.status_code for r in responses] == [200] * 6


async def test_invalid_timezone_is_rejected(client, auth):
    resp = await client.put("/users/me", json={"timezone": "Mars/Base"}, headers=auth)
    assert resp.status_code == 422


async def test_delete_account_removes_user_and_all_their_data(client, auth, db, user_id):
    await client.post("/focus/sessions", json={"duration_minutes": 25}, headers=auth)
    await client.get("/progress/summary", headers=auth)
    await client.post("/focus/lock", json={"apps": ["instagram"], "duration_minutes": 30}, headers=auth)

    admin = MagicMock()
    with patch("app.core.supabase.supabase_client", admin):
        resp = await client.delete("/users/me", headers=auth)

    assert resp.status_code == 204
    admin.auth.admin.delete_user.assert_called_once_with(str(user_id))
    for table in ("users", "habits", "focus_sessions", "attention_scores", "subscriptions", "focus_locks"):
        assert (await db.execute(text(f"SELECT count(*) FROM {table}"))).scalar_one() == 0, table


async def test_jwks_failure_is_not_cached():
    """One network blip must not lock every user out until a restart."""
    from app.core import security

    good = MagicMock()
    good.json.return_value = {"keys": [{"kid": "k1"}]}
    with patch.object(security.httpx, "get", side_effect=[OSError("down"), good]):
        assert security._fetch_jwks() == []
        assert security._fetch_jwks() == [{"kid": "k1"}]


async def test_a_slow_first_request_finds_the_profile_another_one_made(client, monkeypatch):
    """Right after sign-up, one request may finish while another still waits for Supabase."""
    import app.core.supabase as supabase

    waiting, finish, calls = asyncio.Event(), asyncio.Event(), 0

    async def find_auth_email(uid):
        nonlocal calls
        calls += 1
        if calls == 1:
            waiting.set()
            await finish.wait()
        return "slow@example.com"

    monkeypatch.setattr(supabase, "find_auth_email", find_auth_email)
    headers = {"Authorization": f"Bearer {make_token(uuid.uuid4(), 'slow@example.com')}"}
    slow = asyncio.create_task(client.get("/users/me", headers=headers))
    await waiting.wait()
    assert (await client.get("/users/me", headers=headers)).status_code == 200
    finish.set()
    assert (await slow).status_code == 200
