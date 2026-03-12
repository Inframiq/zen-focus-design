import pytest


async def _signup_and_token(client, email="focus@example.com"):
    resp = await client.post("/auth/signup", json={
        "email": email, "password": "pass123", "display_name": "User", "timezone": "UTC"
    })
    return resp.json()["access_token"]


@pytest.mark.asyncio
async def test_start_session(client):
    token = await _signup_and_token(client, "start@example.com")
    resp = await client.post("/focus/start", json={"planned_duration": 25}, headers={"Authorization": f"Bearer {token}"})
    assert resp.status_code == 201
    assert resp.json()["status"] == "active"


@pytest.mark.asyncio
async def test_start_duplicate_session(client):
    token = await _signup_and_token(client, "dup_session@example.com")
    await client.post("/focus/start", json={"planned_duration": 25}, headers={"Authorization": f"Bearer {token}"})
    resp = await client.post("/focus/start", json={"planned_duration": 25}, headers={"Authorization": f"Bearer {token}"})
    assert resp.status_code == 409


@pytest.mark.asyncio
async def test_end_session(client):
    token = await _signup_and_token(client, "end@example.com")
    start_resp = await client.post("/focus/start", json={"planned_duration": 25}, headers={"Authorization": f"Bearer {token}"})
    session_id = start_resp.json()["id"]
    resp = await client.post("/focus/end", json={"session_id": session_id, "status": "completed"}, headers={"Authorization": f"Bearer {token}"})
    assert resp.status_code == 200
    assert resp.json()["status"] == "completed"


@pytest.mark.asyncio
async def test_log_distraction(client):
    token = await _signup_and_token(client, "distract@example.com")
    start_resp = await client.post("/focus/start", json={"planned_duration": 25}, headers={"Authorization": f"Bearer {token}"})
    session_id = start_resp.json()["id"]
    resp = await client.post("/focus/distraction", json={"session_id": session_id}, headers={"Authorization": f"Bearer {token}"})
    assert resp.status_code == 200
    assert resp.json()["distraction_count"] == 1


@pytest.mark.asyncio
async def test_get_active_session(client):
    token = await _signup_and_token(client, "active@example.com")
    await client.post("/focus/start", json={"planned_duration": 25}, headers={"Authorization": f"Bearer {token}"})
    resp = await client.get("/focus/active", headers={"Authorization": f"Bearer {token}"})
    assert resp.status_code == 200
    assert resp.json()["status"] == "active"
