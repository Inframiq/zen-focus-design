"""
Test harness.

Runs against a throwaway Postgres (pgserver), or against TEST_DATABASE_URL if you
set one. Every table in that database is wiped between tests, so never point it
at real data. Settings below are dummies: tests never read or contact your
Supabase project.
"""
import os
import shutil
import tempfile
import time
import uuid
from unittest.mock import patch

TEST_SETTINGS = {
    "SUPABASE_URL": "http://supabase.invalid",
    "SUPABASE_ANON_KEY": "test.anon.key",
    "SUPABASE_SERVICE_ROLE_KEY": "test.service.key",
    "SUPABASE_JWT_SECRET": "test-jwt-secret-that-is-long-enough",
    "DATABASE_URL": "postgresql+asyncpg://unused:unused@db.invalid/unused",
    "DATABASE_URL_SYNC": "postgresql://unused:unused@db.invalid/unused",
    "REDIS_URL": "redis://redis.invalid:6379/0",
    "ANTHROPIC_API_KEY": "test",
    "OPENAI_API_KEY": "test",
    "AI_PROVIDER": "anthropic",
    "APP_ENV": "test",
    "CORS_ORIGINS": "http://localhost:3000",
}
os.environ.update(TEST_SETTINGS)

import pytest
import pytest_asyncio
from httpx import ASGITransport, AsyncClient
from jose import jwt
from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine
from sqlalchemy.pool import NullPool

from app.core.database import Base, get_db
from app.core.redis import get_redis
from main import app


@pytest.fixture(scope="session")
def pg_url():
    """Base postgresql:// URL of a disposable server."""
    configured = os.environ.get("TEST_DATABASE_URL")
    if configured:
        yield configured.replace("postgresql+asyncpg://", "postgresql://")
        return
    import pgserver

    data_dir = tempfile.mkdtemp(prefix="zenfocus-pg-")
    server = pgserver.get_server(data_dir, cleanup_mode="stop")
    yield server.get_uri()
    server.cleanup()
    shutil.rmtree(data_dir, ignore_errors=True)


def as_async(url: str) -> str:
    return url.replace("postgresql://", "postgresql+asyncpg://", 1)


@pytest_asyncio.fixture
async def engine(pg_url):
    engine = create_async_engine(as_async(pg_url), poolclass=NullPool)
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
        tables = ", ".join(t.name for t in Base.metadata.sorted_tables)
        await conn.execute(text(f"TRUNCATE {tables} CASCADE"))
    yield engine
    await engine.dispose()


@pytest.fixture
def session_factory(engine):
    return async_sessionmaker(engine, class_=AsyncSession, expire_on_commit=False)


@pytest_asyncio.fixture
async def db(session_factory):
    async with session_factory() as session:
        yield session


class FakeRedis:
    def __init__(self):
        self.store = {}

    async def get(self, key):
        return self.store.get(key)

    async def setex(self, key, ttl, value):
        self.store[key] = value

    async def incr(self, key):
        self.store[key] = int(self.store.get(key, 0)) + 1
        return self.store[key]

    async def expire(self, key, ttl):
        return True

    async def decr(self, key):
        self.store[key] = int(self.store.get(key, 0)) - 1
        return self.store[key]

    async def delete(self, *keys):
        for k in keys:
            self.store.pop(k, None)


@pytest.fixture
def redis():
    return FakeRedis()


@pytest.fixture(autouse=True)
def supabase_admin():
    """Stands in for Supabase's admin API. Every sign-in exists unless a test says otherwise."""
    with patch("app.core.supabase.supabase_client") as supabase:
        yield supabase.auth.admin


@pytest_asyncio.fixture
async def client(session_factory, redis):
    async def override_db():
        async with session_factory() as session:
            yield session

    async def override_redis():
        return redis

    app.dependency_overrides[get_db] = override_db
    app.dependency_overrides[get_redis] = override_redis
    app.state.limiter.reset()

    transport = ASGITransport(app=app, raise_app_exceptions=False)
    async with AsyncClient(transport=transport, base_url="http://test") as ac:
        yield ac

    app.dependency_overrides.clear()


def make_token(user_id=None, email="user@example.com", **metadata) -> str:
    """A token signed exactly as Supabase signs HS256 access tokens."""
    return jwt.encode(
        {
            "sub": str(user_id or uuid.uuid4()),
            "email": email,
            "aud": "authenticated",
            "exp": int(time.time()) + 3600,
            "user_metadata": metadata,
        },
        TEST_SETTINGS["SUPABASE_JWT_SECRET"],
        algorithm="HS256",
    )


@pytest.fixture
def user_id():
    return uuid.uuid4()


@pytest.fixture
def auth(user_id):
    return {"Authorization": f"Bearer {make_token(user_id, 'me@example.com')}"}
