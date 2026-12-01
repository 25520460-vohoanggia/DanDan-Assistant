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

-- Giai đoạn 3: Tài chính cá nhân & Cảnh báo chi tiêu bất thường
CREATE TABLE IF NOT EXISTS public.finance_transactions (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id BIGINT NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  auth_uid UUID DEFAULT auth.uid(),
  platform TEXT NOT NULL DEFAULT 'other',
  type TEXT NOT NULL DEFAULT 'expense' CHECK (type IN ('income', 'expense')),
  amount DOUBLE PRECISION NOT NULL DEFAULT 0,
  currency TEXT NOT NULL DEFAULT 'VND',
  category TEXT NOT NULL DEFAULT 'Khác',
  description TEXT NOT NULL DEFAULT '',
  transaction_time TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  source TEXT NOT NULL DEFAULT 'manual',
  raw_notification TEXT DEFAULT '',
  is_flagged INTEGER NOT NULL DEFAULT 0,
  note TEXT DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_finance_user_time
  ON public.finance_transactions(user_id, transaction_time DESC);
CREATE INDEX IF NOT EXISTS idx_finance_user_platform
  ON public.finance_transactions(user_id, platform, type);
CREATE INDEX IF NOT EXISTS idx_finance_auth_uid
  ON public.finance_transactions(auth_uid, transaction_time DESC);

ALTER TABLE public.finance_transactions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.finance_transactions FROM anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.finance_transactions TO authenticated;

CREATE POLICY "finance_select_own" ON public.finance_transactions
  FOR SELECT TO authenticated USING ((select auth.uid()) = auth_uid);
CREATE POLICY "finance_insert_own" ON public.finance_transactions
  FOR INSERT TO authenticated WITH CHECK ((select auth.uid()) = auth_uid);
CREATE POLICY "finance_update_own" ON public.finance_transactions
  FOR UPDATE TO authenticated USING ((select auth.uid()) = auth_uid) WITH CHECK ((select auth.uid()) = auth_uid);
CREATE POLICY "finance_delete_own" ON public.finance_transactions
  FOR DELETE TO authenticated USING ((select auth.uid()) = auth_uid);

-- Giai đoạn 3: Nhật ký năng lượng & giấc ngủ hàng ngày
CREATE TABLE IF NOT EXISTS public.health_logs (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id BIGINT NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  auth_uid UUID DEFAULT auth.uid(),
  log_date DATE NOT NULL,
  sleep_hours DOUBLE PRECISION NOT NULL DEFAULT 7.0,
  sleep_quality TEXT NOT NULL DEFAULT 'good',
  steps INTEGER NOT NULL DEFAULT 0,
  energy_score INTEGER NOT NULL DEFAULT 80,
  water_ml INTEGER NOT NULL DEFAULT 2000,
  notes TEXT DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT uq_health_user_date UNIQUE(user_id, log_date)
);

CREATE INDEX IF NOT EXISTS idx_health_user_date
  ON public.health_logs(user_id, log_date DESC);
CREATE INDEX IF NOT EXISTS idx_health_auth_uid
  ON public.health_logs(auth_uid, log_date DESC);

ALTER TABLE public.health_logs ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.health_logs FROM anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.health_logs TO authenticated;

CREATE POLICY "health_select_own" ON public.health_logs
  FOR SELECT TO authenticated USING ((select auth.uid()) = auth_uid);
CREATE POLICY "health_insert_own" ON public.health_logs
  FOR INSERT TO authenticated WITH CHECK ((select auth.uid()) = auth_uid);
CREATE POLICY "health_update_own" ON public.health_logs
  FOR UPDATE TO authenticated USING ((select auth.uid()) = auth_uid) WITH CHECK ((select auth.uid()) = auth_uid);
CREATE POLICY "health_delete_own" ON public.health_logs
  FOR DELETE TO authenticated USING ((select auth.uid()) = auth_uid);

-- Production Personal Workspace: Kho ghi chú & Thông tin cá nhân
CREATE TABLE IF NOT EXISTS public.personal_notes (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id BIGINT NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  auth_uid UUID DEFAULT auth.uid(),
  title TEXT NOT NULL,
  content TEXT NOT NULL DEFAULT '',
  category TEXT NOT NULL DEFAULT 'personal'
    CHECK (category IN ('deadline', 'work', 'personal', 'finance', 'meeting', 'todo', 'reference')),
  due_at TIMESTAMPTZ,
  is_pinned INTEGER NOT NULL DEFAULT 0,
  is_done INTEGER NOT NULL DEFAULT 0,
  tags JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_notes_user_pinned_updated
  ON public.personal_notes(user_id, is_pinned DESC, updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_notes_auth_uid
  ON public.personal_notes(auth_uid, is_pinned DESC, updated_at DESC);

ALTER TABLE public.personal_notes ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.personal_notes FROM anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.personal_notes TO authenticated;

CREATE POLICY "notes_select_own" ON public.personal_notes
  FOR SELECT TO authenticated USING ((select auth.uid()) = auth_uid);
CREATE POLICY "notes_insert_own" ON public.personal_notes
  FOR INSERT TO authenticated WITH CHECK ((select auth.uid()) = auth_uid);
CREATE POLICY "notes_update_own" ON public.personal_notes
  FOR UPDATE TO authenticated USING ((select auth.uid()) = auth_uid) WITH CHECK ((select auth.uid()) = auth_uid);
CREATE POLICY "notes_delete_own" ON public.personal_notes
  FOR DELETE TO authenticated USING ((select auth.uid()) = auth_uid);
