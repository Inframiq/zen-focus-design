import pytest


async def _signup_and_token(client, email="habits@example.com"):
    resp = await client.post("/auth/signup", json={
        "email": email, "password": "pass123", "display_name": "User", "timezone": "UTC"
    })
    return resp.json()["access_token"]


@pytest.mark.asyncio
async def test_default_habits_seeded(client):
    """Signup should seed 4 default habits."""
    token = await _signup_and_token(client, "seed@example.com")
    resp = await client.get("/habits/today", headers={"Authorization": f"Bearer {token}"})
    assert resp.status_code == 200
    assert len(resp.json()) == 4


@pytest.mark.asyncio
async def test_create_habit(client):
    token = await _signup_and_token(client, "create_habit@example.com")
    resp = await client.post("/habits", json={"name": "Cold Shower", "icon": "snowflake"}, headers={"Authorization": f"Bearer {token}"})
    assert resp.status_code == 201
    assert resp.json()["name"] == "Cold Shower"


@pytest.mark.asyncio
async def test_complete_habit(client):
    token = await _signup_and_token(client, "complete_habit@example.com")
    habits_resp = await client.get("/habits", headers={"Authorization": f"Bearer {token}"})
    habit_id = habits_resp.json()[0]["id"]

    resp = await client.post(f"/habits/{habit_id}/complete", headers={"Authorization": f"Bearer {token}"})
    assert resp.status_code == 201


@pytest.mark.asyncio
async def test_double_complete_conflict(client):
    token = await _signup_and_token(client, "double_complete@example.com")
    habits_resp = await client.get("/habits", headers={"Authorization": f"Bearer {token}"})
    habit_id = habits_resp.json()[0]["id"]

    await client.post(f"/habits/{habit_id}/complete", headers={"Authorization": f"Bearer {token}"})
    resp = await client.post(f"/habits/{habit_id}/complete", headers={"Authorization": f"Bearer {token}"})
    assert resp.status_code == 409


@pytest.mark.asyncio
async def test_delete_habit_soft(client):
    token = await _signup_and_token(client, "delete_habit@example.com")
    habits_resp = await client.get("/habits", headers={"Authorization": f"Bearer {token}"})
    habit_id = habits_resp.json()[0]["id"]

    resp = await client.delete(f"/habits/{habit_id}", headers={"Authorization": f"Bearer {token}"})
    assert resp.status_code == 204

    # Should now have 3 active habits
    list_resp = await client.get("/habits", headers={"Authorization": f"Bearer {token}"})
    assert len(list_resp.json()) == 3
