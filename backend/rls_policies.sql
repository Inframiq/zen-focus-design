-- Row Level Security policies for all user tables
-- Run this in Supabase SQL Editor → New Query → Run All

-- Enable RLS on every user-data table
ALTER TABLE users                  ENABLE ROW LEVEL SECURITY;
ALTER TABLE focus_sessions         ENABLE ROW LEVEL SECURITY;
ALTER TABLE habits                 ENABLE ROW LEVEL SECURITY;
ALTER TABLE habit_logs             ENABLE ROW LEVEL SECURITY;
ALTER TABLE attention_scores       ENABLE ROW LEVEL SECURITY;
ALTER TABLE ai_conversations       ENABLE ROW LEVEL SECURITY;
ALTER TABLE ai_messages            ENABLE ROW LEVEL SECURITY;
ALTER TABLE daily_reflections      ENABLE ROW LEVEL SECURITY;
ALTER TABLE focus_locks            ENABLE ROW LEVEL SECURITY;
ALTER TABLE screen_time_reports    ENABLE ROW LEVEL SECURITY;
ALTER TABLE subscriptions          ENABLE ROW LEVEL SECURITY;
ALTER TABLE notification_preferences ENABLE ROW LEVEL SECURITY;

-- users: own row only
CREATE POLICY "users_select_own"  ON users FOR SELECT USING (auth.uid() = id);
CREATE POLICY "users_update_own"  ON users FOR UPDATE USING (auth.uid() = id);
CREATE POLICY "users_insert_own"  ON users FOR INSERT WITH CHECK (auth.uid() = id);
CREATE POLICY "users_delete_own"  ON users FOR DELETE USING (auth.uid() = id);

-- focus_sessions
CREATE POLICY "fs_select_own"  ON focus_sessions FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "fs_insert_own"  ON focus_sessions FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "fs_delete_own"  ON focus_sessions FOR DELETE USING (auth.uid() = user_id);

-- habits
CREATE POLICY "habits_select_own"  ON habits FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "habits_insert_own"  ON habits FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "habits_update_own"  ON habits FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "habits_delete_own"  ON habits FOR DELETE USING (auth.uid() = user_id);

-- habit_logs
CREATE POLICY "hl_select_own"  ON habit_logs FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "hl_insert_own"  ON habit_logs FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "hl_delete_own"  ON habit_logs FOR DELETE USING (auth.uid() = user_id);

-- attention_scores
CREATE POLICY "as_select_own"  ON attention_scores FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "as_insert_own"  ON attention_scores FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "as_update_own"  ON attention_scores FOR UPDATE USING (auth.uid() = user_id);

-- ai_conversations
CREATE POLICY "aic_select_own"  ON ai_conversations FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "aic_insert_own"  ON ai_conversations FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "aic_delete_own"  ON ai_conversations FOR DELETE USING (auth.uid() = user_id);

-- ai_messages (via conversation ownership)
CREATE POLICY "aim_select_own"  ON ai_messages FOR SELECT
  USING (EXISTS (SELECT 1 FROM ai_conversations c WHERE c.id = conversation_id AND c.user_id = auth.uid()));
CREATE POLICY "aim_insert_own"  ON ai_messages FOR INSERT
  WITH CHECK (EXISTS (SELECT 1 FROM ai_conversations c WHERE c.id = conversation_id AND c.user_id = auth.uid()));

-- daily_reflections
CREATE POLICY "dr_select_own"  ON daily_reflections FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "dr_insert_own"  ON daily_reflections FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "dr_update_own"  ON daily_reflections FOR UPDATE USING (auth.uid() = user_id);

-- focus_locks
CREATE POLICY "fl_select_own"  ON focus_locks FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "fl_insert_own"  ON focus_locks FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "fl_update_own"  ON focus_locks FOR UPDATE USING (auth.uid() = user_id);

-- screen_time_reports
CREATE POLICY "str_select_own"  ON screen_time_reports FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "str_insert_own"  ON screen_time_reports FOR INSERT WITH CHECK (auth.uid() = user_id);

-- subscriptions
CREATE POLICY "sub_select_own"  ON subscriptions FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "sub_insert_own"  ON subscriptions FOR INSERT WITH CHECK (auth.uid() = user_id);

-- notification_preferences
CREATE POLICY "np_select_own"  ON notification_preferences FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "np_insert_own"  ON notification_preferences FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "np_update_own"  ON notification_preferences FOR UPDATE USING (auth.uid() = user_id);
