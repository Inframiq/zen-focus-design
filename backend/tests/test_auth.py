import pytest
import pytest_asyncio


@pytest.mark.asyncio
async def test_signup(client):
    resp = await client.post("/auth/signup", json={
        "email": "test@example.com",
        "password": "securepassword123",
        "display_name": "Test User",
        "timezone": "UTC",
    })
    assert resp.status_code == 201
    data = resp.json()
    assert "access_token" in data
    assert "refresh_token" in data


@pytest.mark.asyncio
async def test_signup_duplicate_email(client):
    payload = {"email": "dupe@example.com", "password": "pass123", "display_name": "User", "timezone": "UTC"}
    await client.post("/auth/signup", json=payload)
    resp = await client.post("/auth/signup", json=payload)
    assert resp.status_code == 409


@pytest.mark.asyncio
async def test_login(client):
    await client.post("/auth/signup", json={
        "email": "login@example.com", "password": "pass123", "display_name": "User", "timezone": "UTC"
    })
    resp = await client.post("/auth/login", json={"email": "login@example.com", "password": "pass123"})
    assert resp.status_code == 200
    assert "access_token" in resp.json()


@pytest.mark.asyncio
async def test_login_wrong_password(client):
    await client.post("/auth/signup", json={
        "email": "wrongpass@example.com", "password": "correct", "display_name": "User", "timezone": "UTC"
    })
    resp = await client.post("/auth/login", json={"email": "wrongpass@example.com", "password": "wrong"})
    assert resp.status_code == 401


@pytest.mark.asyncio
async def test_get_me(client):
    signup_resp = await client.post("/auth/signup", json={
        "email": "me@example.com", "password": "pass123", "display_name": "Me User", "timezone": "UTC"
    })
    token = signup_resp.json()["access_token"]
    resp = await client.get("/users/me", headers={"Authorization": f"Bearer {token}"})
    assert resp.status_code == 200
    assert resp.json()["email"] == "me@example.com"


@pytest.mark.asyncio
async def test_refresh_token(client):
    signup_resp = await client.post("/auth/signup", json={
        "email": "refresh@example.com", "password": "pass123", "display_name": "User", "timezone": "UTC"
    })
    refresh_token = signup_resp.json()["refresh_token"]
    resp = await client.post("/auth/refresh", json={"refresh_token": refresh_token})
    assert resp.status_code == 200
    assert "access_token" in resp.json()
