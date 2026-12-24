import pytest

from app.core.config import Settings


@pytest.mark.parametrize("raw", [
    "http://a.test,http://b.test",
    "http://a.test, http://b.test",
    '["http://a.test", "http://b.test"]',
])
def test_cors_origins_accepts_comma_list_and_json(monkeypatch, raw):
    monkeypatch.setenv("CORS_ORIGINS", raw)
    assert Settings().CORS_ORIGINS == ["http://a.test", "http://b.test"]


def test_quotes_pasted_into_a_hosting_dashboard_are_dropped(monkeypatch):
    monkeypatch.setenv("DATABASE_URL", '"postgresql+asyncpg://u:p@host/db"')
    assert Settings().DATABASE_URL == "postgresql+asyncpg://u:p@host/db"


async def test_health_answers_uptime_checkers(client):
    assert (await client.get("/health")).status_code == 200
    assert (await client.head("/health")).status_code == 200


def test_rate_limits_count_each_user_separately():
    from jose import jwt
    from starlette.requests import Request
    from app.core.limiter import user_or_address

    def key(sub):
        token = jwt.encode({"sub": sub}, "k")
        headers = [(b"authorization", f"Bearer {token}".encode())]
        return user_or_address(Request({"type": "http", "headers": headers, "client": ("10.0.0.1", 1)}))

    assert key("a") != key("b")
