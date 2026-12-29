import uuid
from unittest.mock import AsyncMock, MagicMock, patch

import httpx
import pytest
from sqlalchemy import text

from app.core.config import settings

AUTH = "app.api.legal.supabase_auth"
ADMIN = "app.core.supabase.supabase_client"


async def test_privacy_policy_is_public_and_covers_the_sensitive_parts(client, monkeypatch):
    monkeypatch.setattr(settings, "SUPPORT_EMAIL", "help@example.com")
    resp = await client.get("/privacy")
    assert resp.status_code == 200
    for words in ("AccessibilityService", "Anthropic", "/delete-account", "help@example.com"):
        assert words in resp.text


async def test_account_can_be_deleted_on_the_web(client, auth, db, user_id):
    await client.get("/users/me", headers=auth)
    admin = MagicMock()
    verified = httpx.Response(200, json={"user": {"id": str(user_id)}})
    with patch(AUTH, AsyncMock(return_value=verified)) as call, patch(ADMIN, admin):
        resp = await client.post("/delete-account", data={"email": "Me@Example.com", "code": " 123456 "})
    assert resp.status_code == 200
    assert call.await_args.args == ("verify", {"type": "recovery", "email": "me@example.com", "token": "123456"})
    admin.auth.admin.delete_user.assert_called_once_with(str(user_id))
    assert (await db.execute(text("SELECT count(*) FROM users"))).scalar_one() == 0


async def test_wrong_codes_delete_nothing_and_run_out(client, auth, db):
    await client.get("/users/me", headers=auth)
    admin = MagicMock()
    with patch(AUTH, AsyncMock(return_value=httpx.Response(403, json={}))) as call, patch(ADMIN, admin):
        codes = [
            (await client.post("/delete-account", data={"email": "me@example.com", "code": "0"})).status_code
            for _ in range(6)
        ]
    assert codes == [400] * 5 + [429]
    assert call.await_count == 5
    admin.auth.admin.delete_user.assert_not_called()
    assert (await db.execute(text("SELECT count(*) FROM users"))).scalar_one() == 1


async def test_asking_for_a_code_does_not_reveal_who_has_an_account(client):
    pages = []
    for status in (200, 400):
        with patch(AUTH, AsyncMock(return_value=httpx.Response(status, json={}))):
            resp = await client.post("/delete-account/code", data={"email": "a@example.com"})
        pages.append((resp.status_code, resp.text))
    assert pages[0] == pages[1]


async def test_email_is_escaped_on_the_code_page(client):
    with patch(AUTH, AsyncMock(return_value=httpx.Response(200, json={}))):
        resp = await client.post("/delete-account/code", data={"email": '"><script>x</script>'})
    assert "<script>" not in resp.text


async def test_supabase_being_down_is_admitted(client):
    with patch(AUTH, AsyncMock(side_effect=httpx.ConnectError("down"))):
        assert (await client.post("/delete-account/code", data={"email": "a@example.com"})).status_code == 503
        assert (await client.post("/delete-account", data={"email": "a@example.com", "code": "1"})).status_code == 503


async def test_reported_reply_is_saved(client, auth, db, user_id):
    body = {"source": "coach", "reason": "harmful", "content": "Bad advice"}
    assert (await client.post("/ai/report", json=body, headers=auth)).status_code == 204
    row = (await db.execute(text("SELECT user_id, source, reason, content FROM ai_reports"))).one()
    assert tuple(row) == (user_id, "coach", "harmful", "Bad advice")


async def test_reporting_needs_an_account(client):
    body = {"source": "coach", "reason": "harmful", "content": "x"}
    assert (await client.post("/ai/report", json=body)).status_code in (401, 403)


@pytest.mark.parametrize("size,status", [(10, 204), (501, 422)])
async def test_client_errors_are_accepted_but_limited_in_size(client, size, status):
    resp = await client.post("/client-errors", json={"tag": "t", "message": "x" * size})
    assert resp.status_code == status
