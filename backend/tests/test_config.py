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
