-- The schema as shipped before it was fixed: quoted defaults and CHECK values reject
-- every real row. Kept only to test that supabase_schema.sql repairs such a database.
-- AI Monk: Full schema for Supabase
-- Run this in: Supabase Dashboard → SQL Editor → New query


-- Auto-update function
CREATE OR REPLACE FUNCTION update_updated_at()
RETURNS TRIGGER AS $$
BEGIN NEW.updated_at = NOW(); RETURN NEW; END;
$$ LANGUAGE plpgsql;

-- users (id = Supabase auth UUID, no password stored)
CREATE TABLE IF NOT EXISTS users (
  id UUID PRIMARY KEY,
  email VARCHAR(255) NOT NULL UNIQUE,
  display_name VARCHAR(100) NOT NULL,
  timezone VARCHAR(50) NOT NULL DEFAULT '"UTC"',
  discipline_mode VARCHAR(10) NOT NULL DEFAULT '"balanced"',
  fcm_token VARCHAR(500),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT ck_discipline_mode CHECK (discipline_mode IN ('"gentle"', '"balanced"', '"strict"'))
);
CREATE TRIGGER trg_users_updated_at BEFORE UPDATE ON users FOR EACH ROW EXECUTE FUNCTION update_updated_at();

-- notification_preferences
CREATE TABLE IF NOT EXISTS notification_preferences (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
  morning_reminder BOOLEAN NOT NULL DEFAULT true,
  morning_time VARCHAR(5) NOT NULL DEFAULT '"07:00"',
  evening_reminder BOOLEAN NOT NULL DEFAULT true,
  evening_time VARCHAR(5) NOT NULL DEFAULT '"20:00"',
  streak_alerts BOOLEAN NOT NULL DEFAULT true,
  achievement_alerts BOOLEAN NOT NULL DEFAULT true,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- subscriptions
CREATE TABLE IF NOT EXISTS subscriptions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
  plan_type VARCHAR(20) NOT NULL DEFAULT '"free"',
  status VARCHAR(20) NOT NULL DEFAULT '"active"',
  start_date TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  end_date TIMESTAMPTZ,
  cancelled_at TIMESTAMPTZ,
  payment_provider VARCHAR(20),
  payment_provider_id VARCHAR(255),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT ck_subscription_plan CHECK (plan_type IN ('"free"', '"pro_monthly"', '"pro_annual"')),
  CONSTRAINT ck_subscription_status CHECK (status IN ('"active"', '"cancelled"', '"expired"', '"past_due"'))
);
CREATE TRIGGER trg_subscriptions_updated_at BEFORE UPDATE ON subscriptions FOR EACH ROW EXECUTE FUNCTION update_updated_at();

-- focus_sessions
CREATE TABLE IF NOT EXISTS focus_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  planned_duration INTEGER NOT NULL,
  actual_duration INTEGER,
  distraction_count INTEGER NOT NULL DEFAULT 0,
  status VARCHAR(20) NOT NULL DEFAULT '"active"',
  started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  ended_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT ck_session_status CHECK (status IN ('"active"', '"completed"', '"abandoned"'))
);
CREATE INDEX idx_focus_sessions_user ON focus_sessions(user_id, started_at);
CREATE INDEX idx_focus_sessions_active ON focus_sessions(user_id) WHERE status = '"active"';

-- habits
CREATE TABLE IF NOT EXISTS habits (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name VARCHAR(100) NOT NULL,
  description VARCHAR(500),
  icon VARCHAR(50),
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE TRIGGER trg_habits_updated_at BEFORE UPDATE ON habits FOR EACH ROW EXECUTE FUNCTION update_updated_at();

-- habit_logs
CREATE TABLE IF NOT EXISTS habit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  habit_id UUID NOT NULL REFERENCES habits(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  completed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE UNIQUE INDEX uq_habit_log_daily ON habit_logs (habit_id, user_id, DATE(completed_at AT TIME ZONE '"UTC"'));

-- attention_scores
CREATE TABLE IF NOT EXISTS attention_scores (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  calculation_date DATE NOT NULL,
  total_score INTEGER NOT NULL,
  focus_component FLOAT NOT NULL DEFAULT 0,
  habit_component FLOAT NOT NULL DEFAULT 0,
  distraction_component FLOAT NOT NULL DEFAULT 0,
  focus_minutes INTEGER NOT NULL DEFAULT 0,
  habits_completed INTEGER NOT NULL DEFAULT 0,
  habits_total INTEGER NOT NULL DEFAULT 0,
  distraction_count INTEGER NOT NULL DEFAULT 0,
  calculated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(user_id, calculation_date)
);

-- ai_conversations
CREATE TABLE IF NOT EXISTS ai_conversations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title VARCHAR(200),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE TRIGGER trg_ai_conversations_updated_at BEFORE UPDATE ON ai_conversations FOR EACH ROW EXECUTE FUNCTION update_updated_at();

-- ai_messages
CREATE TABLE IF NOT EXISTS ai_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id UUID NOT NULL REFERENCES ai_conversations(id) ON DELETE CASCADE,
  role VARCHAR(20) NOT NULL,
  content TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_ai_messages_conv ON ai_messages(conversation_id, created_at);

-- reflections
CREATE TABLE IF NOT EXISTS reflections (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  reflection_date DATE NOT NULL,
  mood_score INTEGER NOT NULL,
  energy_level INTEGER NOT NULL,
  wins TEXT,
  challenges TEXT,
  intentions TEXT,
  ai_insight TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(user_id, reflection_date)
);

-- screen_time_reports
CREATE TABLE IF NOT EXISTS screen_time_reports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  platform VARCHAR(10) NOT NULL,
  reported_at TIMESTAMPTZ NOT NULL,
  window_minutes INTEGER NOT NULL DEFAULT 5,
  total_social_minutes FLOAT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_screen_time_user ON screen_time_reports(user_id, reported_at);

-- app_usage_entries
CREATE TABLE IF NOT EXISTS app_usage_entries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  report_id UUID NOT NULL REFERENCES screen_time_reports(id) ON DELETE CASCADE,
  package_name VARCHAR(200) NOT NULL,
  app_label VARCHAR(200) NOT NULL,
  foreground_minutes FLOAT NOT NULL,
  is_social BOOLEAN NOT NULL DEFAULT false
);

-- focus_locks
CREATE TABLE IF NOT EXISTS focus_locks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  locked_apps VARCHAR(2000) NOT NULL,
  duration_minutes INTEGER NOT NULL,
  started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  ends_at TIMESTAMPTZ NOT NULL,
  unlocked_early BOOLEAN NOT NULL DEFAULT false,
  unlock_reason VARCHAR(500),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_focus_locks_user ON focus_locks(user_id);
CREATE INDEX idx_focus_locks_active ON focus_locks(user_id, ends_at) WHERE unlocked_early = false;

-- Mark alembic as fully migrated (skip running migrations manually)
CREATE TABLE IF NOT EXISTS alembic_version (version_num VARCHAR(32) NOT NULL PRIMARY KEY);
INSERT INTO alembic_version VALUES ('"0005"') ON CONFLICT DO NOTHING;


-- Migration 0006: personal profile fields (run if you already ran the initial schema)
ALTER TABLE users ADD COLUMN IF NOT EXISTS age INTEGER;
ALTER TABLE users ADD COLUMN IF NOT EXISTS gender VARCHAR(20);
ALTER TABLE users ADD COLUMN IF NOT EXISTS occupation VARCHAR(100);
ALTER TABLE users ADD COLUMN IF NOT EXISTS work_start_time VARCHAR(5);
ALTER TABLE users ADD COLUMN IF NOT EXISTS work_end_time VARCHAR(5);
ALTER TABLE users ADD COLUMN IF NOT EXISTS daily_focus_goal INTEGER;
ALTER TABLE users ADD COLUMN IF NOT EXISTS onboarding_complete BOOLEAN NOT NULL DEFAULT false;
