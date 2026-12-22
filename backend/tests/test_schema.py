"""The SQL people actually run must produce the database the code expects."""
import asyncio
import uuid
from pathlib import Path

import asyncpg
import pytest
import pytest_asyncio

from app.core.config import settings
from app.core.database import Base

BACKEND = Path(__file__).parent.parent
SCHEMA = (BACKEND / "supabase_schema.sql").read_text(encoding="utf8")
RLS = (BACKEND / "rls_policies.sql").read_text(encoding="utf8")
BROKEN = (BACKEND / "tests/fixtures/broken_schema.sql").read_text(encoding="utf8")

# What Supabase provides that plain Postgres doesn't.
SUPABASE_STUB = """
CREATE SCHEMA auth;
CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE
  AS $$ SELECT nullif(current_setting('test.uid', true), '')::uuid $$;
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
    CREATE ROLE authenticated;
  END IF;
END $$;
GRANT USAGE ON SCHEMA public, auth TO authenticated;
"""


@pytest_asyncio.fixture
async def blank(pg_url):
    """(connection, url) for a new empty database."""
    name = f"schema_{uuid.uuid4().hex}"
    admin = await asyncpg.connect(pg_url)
    await admin.execute(f"CREATE DATABASE {name}")
    base, _, query = pg_url.partition("?")
    url = base.rsplit("/", 1)[0] + "/" + name + (f"?{query}" if query else "")
    conn = await asyncpg.connect(url)
    yield conn, url
    await conn.close()
    await admin.execute(f"DROP DATABASE {name} WITH (FORCE)")
    await admin.close()


async def assert_usable(conn):
    rows = await conn.fetch(
        "SELECT table_name, column_name FROM information_schema.columns WHERE table_schema = 'public'"
    )
    actual = {(r["table_name"], r["column_name"]) for r in rows}
    expected = {(t.name, c.name) for t in Base.metadata.sorted_tables for c in t.columns}
    assert expected - actual == set()

    uid, habit = uuid.uuid4(), uuid.uuid4()
    await conn.execute("INSERT INTO users (id, email, display_name) VALUES ($1, 'n@x.test', 'n')", uid)
    assert await conn.fetchval("SELECT discipline_mode || timezone FROM users WHERE id = $1", uid) == "balancedUTC"
    await conn.execute("INSERT INTO subscriptions (user_id, plan_type, status) VALUES ($1, 'free', 'active')", uid)
    await conn.execute("INSERT INTO focus_sessions (user_id, planned_duration, status) VALUES ($1, 5, 'completed')", uid)
    await conn.execute("INSERT INTO habits (id, user_id, name, client_id) VALUES ($1, $2, 'h', 'c1')", habit, uid)
    log = "INSERT INTO habit_logs (habit_id, user_id, completed_on) VALUES ($1, $2, $3::text::date)"
    await conn.execute(log, habit, uid, "2026-03-01")
    await conn.execute(log, habit, uid, "2026-03-02")
    with pytest.raises(asyncpg.UniqueViolationError):
        await conn.execute(log, habit, uid, "2026-03-02")
    with pytest.raises(asyncpg.UniqueViolationError):
        await conn.execute("INSERT INTO habits (user_id, name, client_id) VALUES ($1, 'h', 'c1')", uid)


async def test_migrations_build_a_usable_database(blank, monkeypatch):
    from alembic import command
    from alembic.config import Config

    conn, url = blank
    monkeypatch.setattr(settings, "DATABASE_URL_SYNC", url)
    monkeypatch.chdir(BACKEND)
    await asyncio.to_thread(command.upgrade, Config("alembic/alembic.ini"), "head")
    await assert_usable(conn)


async def test_supabase_schema_builds_a_usable_database_and_can_rerun(blank):
    conn, _ = blank
    await conn.execute(SCHEMA)
    await conn.execute(SCHEMA)
    await assert_usable(conn)


async def test_supabase_schema_matches_latest_migration(blank):
    from alembic.config import Config
    from alembic.script import ScriptDirectory

    conn, _ = blank
    await conn.execute(SCHEMA)
    head = ScriptDirectory(str(BACKEND / "alembic")).get_current_head()
    assert [r[0] for r in await conn.fetch("SELECT version_num FROM alembic_version")] == [head]


async def test_supabase_schema_repairs_a_database_made_with_the_broken_version(blank):
    conn, _ = blank
    await conn.execute(BROKEN)
    uid = uuid.uuid4()
    await conn.execute("INSERT INTO users (id, email, display_name) VALUES ($1, 'old@x.test', 'old')", uid)
    await conn.execute("INSERT INTO subscriptions (user_id) VALUES ($1)", uid)

    await conn.execute(SCHEMA)

    row = await conn.fetchrow(
        "SELECT u.discipline_mode, u.timezone, s.plan_type, s.status FROM users u JOIN subscriptions s ON s.user_id = u.id"
    )
    assert tuple(row) == ("balanced", "UTC", "free", "active")
    await assert_usable(conn)


async def test_rls_covers_every_table_and_can_rerun(blank):
    conn, _ = blank
    await conn.execute(SUPABASE_STUB + SCHEMA)
    await conn.execute(RLS)
    await conn.execute(RLS)
    unprotected = await conn.fetch(
        "SELECT relname FROM pg_class WHERE relnamespace = 'public'::regnamespace AND relkind = 'r' AND NOT relrowsecurity"
    )
    assert [r[0] for r in unprotected] == []


async def test_signed_in_user_cannot_write_their_own_subscription(blank):
    conn, _ = blank
    await conn.execute(SUPABASE_STUB + SCHEMA)
    await conn.execute(RLS)
    await conn.execute("GRANT ALL ON ALL TABLES IN SCHEMA public TO authenticated")
    uid, other = uuid.uuid4(), uuid.uuid4()
    for u in (uid, other):
        await conn.execute("INSERT INTO users (id, email, display_name) VALUES ($1, $2, 'n')", u, f"{u}@x.test")

    await conn.execute("SET ROLE authenticated")
    await conn.execute(f"SET test.uid = '{uid}'")
    assert await conn.fetchval("SELECT count(*) FROM users") == 1  # only their own row
    with pytest.raises(asyncpg.InsufficientPrivilegeError):
        await conn.execute("INSERT INTO subscriptions (user_id, plan_type) VALUES ($1, 'pro_annual')", uid)
    await conn.execute("RESET ROLE")
