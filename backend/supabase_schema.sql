-- Schema chuẩn PostgreSQL / Supabase cho Life OS Assistant (Giai đoạn 1)
-- Hỗ trợ cả kết nối trực tiếp PostgreSQL lẫn Supabase Auth + Data API (RLS)

CREATE TABLE IF NOT EXISTS public.users (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  auth_uid UUID UNIQUE DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT,
  full_name TEXT NOT NULL,
  city TEXT NOT NULL DEFAULT 'Ho Chi Minh City',
  latitude DOUBLE PRECISION NOT NULL DEFAULT 10.8231,
  longitude DOUBLE PRECISION NOT NULL DEFAULT 106.6297,
  google_calendar_connected INTEGER NOT NULL DEFAULT 0,
  google_refresh_token TEXT,
  google_access_token TEXT,
  google_token_expiry BIGINT,
  google_calendar_id TEXT DEFAULT 'primary',
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS public.schedules (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id BIGINT NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  auth_uid UUID DEFAULT auth.uid(),
  title TEXT NOT NULL,
  description TEXT DEFAULT '',
  start_time TEXT NOT NULL,
  end_time TEXT,
  category TEXT NOT NULL DEFAULT 'personal',
  priority TEXT NOT NULL DEFAULT 'other',
  is_completed INTEGER NOT NULL DEFAULT 0,
  reminder_minutes INTEGER NOT NULL DEFAULT 15,
  source TEXT NOT NULL DEFAULT 'local',
  external_id TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_schedules_user_external
  ON public.schedules(user_id, source, external_id)
  WHERE external_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_schedules_user_upcoming
  ON public.schedules(user_id, is_completed, start_time);

CREATE INDEX IF NOT EXISTS idx_schedules_auth_uid
  ON public.schedules(auth_uid, is_completed, start_time);

CREATE TABLE IF NOT EXISTS public.timers (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id BIGINT NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  auth_uid UUID DEFAULT auth.uid(),
  label TEXT NOT NULL,
  duration_seconds INTEGER NOT NULL,
  target_time TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'running',
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_timers_user_status
  ON public.timers(user_id, status, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_timers_auth_uid
  ON public.timers(auth_uid, created_at DESC);

CREATE TABLE IF NOT EXISTS public.sync_logs (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id BIGINT NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  auth_uid UUID DEFAULT auth.uid(),
  provider TEXT NOT NULL,
  status TEXT NOT NULL,
  synced_count INTEGER NOT NULL DEFAULT 0,
  message TEXT DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_sync_logs_user_created
  ON public.sync_logs(user_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_sync_logs_auth_uid
  ON public.sync_logs(auth_uid, created_at DESC);

ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.schedules ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.timers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sync_logs ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.users, public.schedules, public.timers, public.sync_logs FROM anon, authenticated;
GRANT USAGE ON SCHEMA public TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.users, public.schedules, public.timers, public.sync_logs TO authenticated;

CREATE POLICY "users_select_own" ON public.users
  FOR SELECT TO authenticated USING ((select auth.uid()) = auth_uid);
CREATE POLICY "users_insert_own" ON public.users
  FOR INSERT TO authenticated WITH CHECK ((select auth.uid()) = auth_uid);
CREATE POLICY "users_update_own" ON public.users
  FOR UPDATE TO authenticated USING ((select auth.uid()) = auth_uid) WITH CHECK ((select auth.uid()) = auth_uid);

CREATE POLICY "schedules_select_own" ON public.schedules
  FOR SELECT TO authenticated USING ((select auth.uid()) = auth_uid);
CREATE POLICY "schedules_insert_own" ON public.schedules
  FOR INSERT TO authenticated WITH CHECK ((select auth.uid()) = auth_uid);
CREATE POLICY "schedules_update_own" ON public.schedules
  FOR UPDATE TO authenticated USING ((select auth.uid()) = auth_uid) WITH CHECK ((select auth.uid()) = auth_uid);
CREATE POLICY "schedules_delete_own" ON public.schedules
  FOR DELETE TO authenticated USING ((select auth.uid()) = auth_uid);

CREATE POLICY "timers_select_own" ON public.timers
  FOR SELECT TO authenticated USING ((select auth.uid()) = auth_uid);
CREATE POLICY "timers_insert_own" ON public.timers
  FOR INSERT TO authenticated WITH CHECK ((select auth.uid()) = auth_uid);
CREATE POLICY "timers_update_own" ON public.timers
  FOR UPDATE TO authenticated USING ((select auth.uid()) = auth_uid) WITH CHECK ((select auth.uid()) = auth_uid);
CREATE POLICY "timers_delete_own" ON public.timers
  FOR DELETE TO authenticated USING ((select auth.uid()) = auth_uid);

CREATE POLICY "sync_logs_select_own" ON public.sync_logs
  FOR SELECT TO authenticated USING ((select auth.uid()) = auth_uid);
CREATE POLICY "sync_logs_insert_own" ON public.sync_logs
  FOR INSERT TO authenticated WITH CHECK ((select auth.uid()) = auth_uid);

-- Giai đoạn 2: Tin tức AI & Dọn tin lúc 00:00 (lưu 7 ngày)
CREATE TABLE IF NOT EXISTS public.news_items (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id BIGINT NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  auth_uid UUID DEFAULT auth.uid(),
  title TEXT NOT NULL,
  source TEXT NOT NULL DEFAULT '',
  url TEXT NOT NULL DEFAULT '',
  category TEXT NOT NULL DEFAULT 'general',
  summary TEXT NOT NULL DEFAULT '',
  ai_highlights JSONB NOT NULL DEFAULT '[]'::jsonb,
  is_saved INTEGER NOT NULL DEFAULT 0,
  expires_at TIMESTAMPTZ NOT NULL,
  fetched_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_news_items_user_expires
  ON public.news_items(user_id, is_saved, expires_at);

CREATE INDEX IF NOT EXISTS idx_news_items_user_fetched
  ON public.news_items(user_id, fetched_at DESC);

CREATE INDEX IF NOT EXISTS idx_news_items_auth_uid
  ON public.news_items(auth_uid, is_saved, expires_at);

-- Giai đoạn 2: Phân loại Email & Trích xuất lịch hẹn
CREATE TABLE IF NOT EXISTS public.email_messages (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id BIGINT NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  auth_uid UUID DEFAULT auth.uid(),
  external_id TEXT,
  sender TEXT NOT NULL DEFAULT '',
  subject TEXT NOT NULL DEFAULT '',
  snippet TEXT NOT NULL DEFAULT '',
  body TEXT NOT NULL DEFAULT '',
  category TEXT NOT NULL DEFAULT 'Khác',
  priority TEXT NOT NULL DEFAULT 'normal',
  extracted_event_json JSONB,
  proposal_status TEXT NOT NULL DEFAULT 'none'
    CHECK (proposal_status IN ('none', 'pending', 'confirmed', 'dismissed')),
  linked_schedule_id BIGINT REFERENCES public.schedules(id) ON DELETE SET NULL,
  is_archived INTEGER NOT NULL DEFAULT 0,
  received_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_email_messages_user_external
  ON public.email_messages(user_id, external_id)
  WHERE external_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_email_messages_user_status
  ON public.email_messages(user_id, proposal_status, received_at DESC);

CREATE INDEX IF NOT EXISTS idx_email_messages_auth_uid
  ON public.email_messages(auth_uid, proposal_status, received_at DESC);

CREATE INDEX IF NOT EXISTS idx_email_messages_linked_schedule
  ON public.email_messages(linked_schedule_id)
  WHERE linked_schedule_id IS NOT NULL;

-- Giai đoạn 2 (mở rộng): Tùy chọn chủ đề Tin tức/RSS & Kết nối Email IMAP riêng của người dùng
CREATE TABLE IF NOT EXISTS public.user_preferences (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id BIGINT NOT NULL UNIQUE REFERENCES public.users(id) ON DELETE CASCADE,
  auth_uid UUID DEFAULT auth.uid(),
  news_topics JSONB NOT NULL DEFAULT '["tech","vietnam","business","world"]'::jsonb,
  custom_rss_feeds JSONB NOT NULL DEFAULT '[]'::jsonb,
  imap_provider TEXT NOT NULL DEFAULT 'gmail',
  imap_host TEXT NOT NULL DEFAULT '',
  imap_port INTEGER NOT NULL DEFAULT 993,
  imap_user TEXT NOT NULL DEFAULT '',
  imap_pass_enc TEXT NOT NULL DEFAULT '',
  imap_use_tls INTEGER NOT NULL DEFAULT 1,
  imap_last_sync_at TIMESTAMPTZ,
  imap_last_error TEXT DEFAULT '',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_user_preferences_auth_uid
  ON public.user_preferences(auth_uid);

ALTER TABLE public.news_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.email_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_preferences ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.news_items, public.email_messages, public.user_preferences FROM anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.news_items, public.email_messages, public.user_preferences TO authenticated;

CREATE POLICY "news_items_select_own" ON public.news_items
  FOR SELECT TO authenticated USING ((select auth.uid()) = auth_uid);
CREATE POLICY "news_items_insert_own" ON public.news_items
  FOR INSERT TO authenticated WITH CHECK ((select auth.uid()) = auth_uid);
CREATE POLICY "news_items_update_own" ON public.news_items
  FOR UPDATE TO authenticated USING ((select auth.uid()) = auth_uid) WITH CHECK ((select auth.uid()) = auth_uid);
CREATE POLICY "news_items_delete_own" ON public.news_items
  FOR DELETE TO authenticated USING ((select auth.uid()) = auth_uid);

CREATE POLICY "email_messages_select_own" ON public.email_messages
  FOR SELECT TO authenticated USING ((select auth.uid()) = auth_uid);
CREATE POLICY "email_messages_insert_own" ON public.email_messages
  FOR INSERT TO authenticated WITH CHECK ((select auth.uid()) = auth_uid);
CREATE POLICY "email_messages_update_own" ON public.email_messages
  FOR UPDATE TO authenticated USING ((select auth.uid()) = auth_uid) WITH CHECK ((select auth.uid()) = auth_uid);
CREATE POLICY "email_messages_delete_own" ON public.email_messages
  FOR DELETE TO authenticated USING ((select auth.uid()) = auth_uid);

CREATE POLICY "user_preferences_select_own" ON public.user_preferences
  FOR SELECT TO authenticated USING ((select auth.uid()) = auth_uid);
CREATE POLICY "user_preferences_insert_own" ON public.user_preferences
  FOR INSERT TO authenticated WITH CHECK ((select auth.uid()) = auth_uid);
CREATE POLICY "user_preferences_update_own" ON public.user_preferences
  FOR UPDATE TO authenticated USING ((select auth.uid()) = auth_uid) WITH CHECK ((select auth.uid()) = auth_uid);
CREATE POLICY "user_preferences_delete_own" ON public.user_preferences
  FOR DELETE TO authenticated USING ((select auth.uid()) = auth_uid);
