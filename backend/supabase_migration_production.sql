-- Idempotent Production Migration for DanDan / Life OS Workspace (MoMo Tech Contest 2026)
-- Safe to run repeatedly in Supabase SQL Editor without dropping existing data.

-- Ensure schedules.end_time exists on legacy schemas
ALTER TABLE public.schedules
  ADD COLUMN IF NOT EXISTS end_time TEXT;

-- 1. Ensure finance_transactions exists with anomaly flags & notes
CREATE TABLE IF NOT EXISTS public.finance_transactions (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id BIGINT NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  auth_uid UUID DEFAULT auth.uid(),
  platform TEXT NOT NULL DEFAULT 'other',
  type TEXT NOT NULL DEFAULT 'expense',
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

ALTER TABLE public.finance_transactions
  ADD COLUMN IF NOT EXISTS is_flagged INTEGER NOT NULL DEFAULT 0;
ALTER TABLE public.finance_transactions
  ADD COLUMN IF NOT EXISTS note TEXT DEFAULT '';

CREATE INDEX IF NOT EXISTS idx_finance_user_time
  ON public.finance_transactions(user_id, transaction_time DESC);
CREATE INDEX IF NOT EXISTS idx_finance_user_platform
  ON public.finance_transactions(user_id, platform, type);
CREATE INDEX IF NOT EXISTS idx_finance_auth_uid
  ON public.finance_transactions(auth_uid, transaction_time DESC);

ALTER TABLE public.finance_transactions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.finance_transactions FROM anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.finance_transactions TO authenticated;

DROP POLICY IF EXISTS "finance_select_own" ON public.finance_transactions;
CREATE POLICY "finance_select_own" ON public.finance_transactions
  FOR SELECT TO authenticated USING ((select auth.uid()) = auth_uid);

DROP POLICY IF EXISTS "finance_insert_own" ON public.finance_transactions;
CREATE POLICY "finance_insert_own" ON public.finance_transactions
  FOR INSERT TO authenticated WITH CHECK ((select auth.uid()) = auth_uid);

DROP POLICY IF EXISTS "finance_update_own" ON public.finance_transactions;
CREATE POLICY "finance_update_own" ON public.finance_transactions
  FOR UPDATE TO authenticated USING ((select auth.uid()) = auth_uid) WITH CHECK ((select auth.uid()) = auth_uid);

DROP POLICY IF EXISTS "finance_delete_own" ON public.finance_transactions;
CREATE POLICY "finance_delete_own" ON public.finance_transactions
  FOR DELETE TO authenticated USING ((select auth.uid()) = auth_uid);

-- 2. Ensure health_logs exists with strict RLS policies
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

DROP POLICY IF EXISTS "health_select_own" ON public.health_logs;
CREATE POLICY "health_select_own" ON public.health_logs
  FOR SELECT TO authenticated USING ((select auth.uid()) = auth_uid);

DROP POLICY IF EXISTS "health_insert_own" ON public.health_logs;
CREATE POLICY "health_insert_own" ON public.health_logs
  FOR INSERT TO authenticated WITH CHECK ((select auth.uid()) = auth_uid);

DROP POLICY IF EXISTS "health_update_own" ON public.health_logs;
CREATE POLICY "health_update_own" ON public.health_logs
  FOR UPDATE TO authenticated USING ((select auth.uid()) = auth_uid) WITH CHECK ((select auth.uid()) = auth_uid);

DROP POLICY IF EXISTS "health_delete_own" ON public.health_logs;
CREATE POLICY "health_delete_own" ON public.health_logs
  FOR DELETE TO authenticated USING ((select auth.uid()) = auth_uid);

-- 3. Create personal_notes table + RLS policies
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

ALTER TABLE public.personal_notes
  DROP CONSTRAINT IF EXISTS personal_notes_category_check;
ALTER TABLE public.personal_notes
  ADD CONSTRAINT personal_notes_category_check
  CHECK (category IN ('deadline', 'work', 'personal', 'finance', 'meeting', 'todo', 'reference'));

CREATE INDEX IF NOT EXISTS idx_notes_user_pinned_updated
  ON public.personal_notes(user_id, is_pinned DESC, updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_notes_auth_uid
  ON public.personal_notes(auth_uid, is_pinned DESC, updated_at DESC);

ALTER TABLE public.personal_notes ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.personal_notes FROM anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.personal_notes TO authenticated;

DROP POLICY IF EXISTS "notes_select_own" ON public.personal_notes;
CREATE POLICY "notes_select_own" ON public.personal_notes
  FOR SELECT TO authenticated USING ((select auth.uid()) = auth_uid);

DROP POLICY IF EXISTS "notes_insert_own" ON public.personal_notes;
CREATE POLICY "notes_insert_own" ON public.personal_notes
  FOR INSERT TO authenticated WITH CHECK ((select auth.uid()) = auth_uid);

DROP POLICY IF EXISTS "notes_update_own" ON public.personal_notes;
CREATE POLICY "notes_update_own" ON public.personal_notes
  FOR UPDATE TO authenticated USING ((select auth.uid()) = auth_uid) WITH CHECK ((select auth.uid()) = auth_uid);

DROP POLICY IF EXISTS "notes_delete_own" ON public.personal_notes;
CREATE POLICY "notes_delete_own" ON public.personal_notes
  FOR DELETE TO authenticated USING ((select auth.uid()) = auth_uid);


-- 4. Focus Fishing (Pomodoro Game) tables + RLS policies
CREATE TABLE IF NOT EXISTS public.fishing_profiles (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id BIGINT NOT NULL UNIQUE REFERENCES public.users(id) ON DELETE CASCADE,
  auth_uid UUID DEFAULT auth.uid(),
  character_gender TEXT NOT NULL DEFAULT 'female' CHECK (character_gender IN ('male', 'female')),
  fp_balance INTEGER NOT NULL DEFAULT 0 CHECK (fp_balance >= 0),
  total_valid_minutes INTEGER NOT NULL DEFAULT 0 CHECK (total_valid_minutes >= 0),
  completed_sessions INTEGER NOT NULL DEFAULT 0 CHECK (completed_sessions >= 0),
  current_streak INTEGER NOT NULL DEFAULT 0 CHECK (current_streak >= 0),
  daily_streak INTEGER NOT NULL DEFAULT 0 CHECK (daily_streak >= 0),
  last_focus_date TEXT,
  daily_valid_minutes INTEGER NOT NULL DEFAULT 0 CHECK (daily_valid_minutes >= 0),
  daily_goal_date TEXT,
  daily_goal_claimed INTEGER NOT NULL DEFAULT 0,
  fishing_level INTEGER NOT NULL DEFAULT 1,
  equipped_items JSONB NOT NULL DEFAULT '{}'::jsonb,
  achievements JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_fishing_profiles_auth_uid
  ON public.fishing_profiles(auth_uid);

ALTER TABLE public.fishing_profiles ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.fishing_profiles FROM anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.fishing_profiles TO authenticated;

DROP POLICY IF EXISTS "fishing_profiles_select_own" ON public.fishing_profiles;
CREATE POLICY "fishing_profiles_select_own" ON public.fishing_profiles
  FOR SELECT TO authenticated USING ((select auth.uid()) = auth_uid);
DROP POLICY IF EXISTS "fishing_profiles_insert_own" ON public.fishing_profiles;
CREATE POLICY "fishing_profiles_insert_own" ON public.fishing_profiles
  FOR INSERT TO authenticated WITH CHECK ((select auth.uid()) = auth_uid);
DROP POLICY IF EXISTS "fishing_profiles_update_own" ON public.fishing_profiles;
CREATE POLICY "fishing_profiles_update_own" ON public.fishing_profiles
  FOR UPDATE TO authenticated USING ((select auth.uid()) = auth_uid) WITH CHECK ((select auth.uid()) = auth_uid);
DROP POLICY IF EXISTS "fishing_profiles_delete_own" ON public.fishing_profiles;
CREATE POLICY "fishing_profiles_delete_own" ON public.fishing_profiles
  FOR DELETE TO authenticated USING ((select auth.uid()) = auth_uid);

CREATE TABLE IF NOT EXISTS public.fishing_sessions (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id BIGINT NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  auth_uid UUID DEFAULT auth.uid(),
  mode TEXT NOT NULL DEFAULT 'focus' CHECK (mode IN ('focus', 'break')),
  label TEXT NOT NULL DEFAULT 'Phiên tập trung',
  duration_seconds INTEGER NOT NULL DEFAULT 1500,
  status TEXT NOT NULL DEFAULT 'running' CHECK (status IN ('running', 'paused', 'completed', 'cancelled')),
  accumulated_seconds INTEGER NOT NULL DEFAULT 0,
  started_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  last_resumed_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  paused_at TIMESTAMPTZ,
  completed_at TIMESTAMPTZ,
  is_interrupted INTEGER NOT NULL DEFAULT 0,
  interrupt_reason TEXT DEFAULT '',
  reward_eligible INTEGER NOT NULL DEFAULT 1,
  reward_claimed INTEGER NOT NULL DEFAULT 0,
  fp_awarded INTEGER NOT NULL DEFAULT 0,
  last_caught_minute INTEGER NOT NULL DEFAULT 0,
  temp_catches JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_fishing_sessions_user_status
  ON public.fishing_sessions(user_id, status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_fishing_sessions_auth_uid
  ON public.fishing_sessions(auth_uid, status, created_at DESC);

ALTER TABLE public.fishing_sessions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.fishing_sessions FROM anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.fishing_sessions TO authenticated;

DROP POLICY IF EXISTS "fishing_sessions_select_own" ON public.fishing_sessions;
CREATE POLICY "fishing_sessions_select_own" ON public.fishing_sessions
  FOR SELECT TO authenticated USING ((select auth.uid()) = auth_uid);
DROP POLICY IF EXISTS "fishing_sessions_insert_own" ON public.fishing_sessions;
CREATE POLICY "fishing_sessions_insert_own" ON public.fishing_sessions
  FOR INSERT TO authenticated WITH CHECK ((select auth.uid()) = auth_uid);
DROP POLICY IF EXISTS "fishing_sessions_update_own" ON public.fishing_sessions;
CREATE POLICY "fishing_sessions_update_own" ON public.fishing_sessions
  FOR UPDATE TO authenticated USING ((select auth.uid()) = auth_uid) WITH CHECK ((select auth.uid()) = auth_uid);
DROP POLICY IF EXISTS "fishing_sessions_delete_own" ON public.fishing_sessions;
CREATE POLICY "fishing_sessions_delete_own" ON public.fishing_sessions
  FOR DELETE TO authenticated USING ((select auth.uid()) = auth_uid);

CREATE TABLE IF NOT EXISTS public.fishing_catches (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id BIGINT NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  auth_uid UUID DEFAULT auth.uid(),
  session_id BIGINT REFERENCES public.fishing_sessions(id) ON DELETE SET NULL,
  item_key TEXT NOT NULL,
  item_name TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'item',
  rarity TEXT NOT NULL DEFAULT 'common',
  caught_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_fishing_catches_user_time
  ON public.fishing_catches(user_id, caught_at DESC);
CREATE INDEX IF NOT EXISTS idx_fishing_catches_auth_uid
  ON public.fishing_catches(auth_uid, caught_at DESC);

ALTER TABLE public.fishing_catches ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.fishing_catches FROM anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.fishing_catches TO authenticated;

DROP POLICY IF EXISTS "fishing_catches_select_own" ON public.fishing_catches;
CREATE POLICY "fishing_catches_select_own" ON public.fishing_catches
  FOR SELECT TO authenticated USING ((select auth.uid()) = auth_uid);
DROP POLICY IF EXISTS "fishing_catches_insert_own" ON public.fishing_catches;
CREATE POLICY "fishing_catches_insert_own" ON public.fishing_catches
  FOR INSERT TO authenticated WITH CHECK ((select auth.uid()) = auth_uid);
DROP POLICY IF EXISTS "fishing_catches_delete_own" ON public.fishing_catches;
CREATE POLICY "fishing_catches_delete_own" ON public.fishing_catches
  FOR DELETE TO authenticated USING ((select auth.uid()) = auth_uid);

CREATE TABLE IF NOT EXISTS public.fishing_inventory (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id BIGINT NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  auth_uid UUID DEFAULT auth.uid(),
  item_id TEXT NOT NULL,
  category TEXT NOT NULL,
  purchased_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT uq_fishing_inventory_user_item UNIQUE(user_id, item_id)
);

CREATE INDEX IF NOT EXISTS idx_fishing_inventory_auth_uid
  ON public.fishing_inventory(auth_uid);

ALTER TABLE public.fishing_inventory ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.fishing_inventory FROM anon, authenticated;
GRANT SELECT, INSERT, DELETE ON TABLE public.fishing_inventory TO authenticated;

DROP POLICY IF EXISTS "fishing_inventory_select_own" ON public.fishing_inventory;
CREATE POLICY "fishing_inventory_select_own" ON public.fishing_inventory
  FOR SELECT TO authenticated USING ((select auth.uid()) = auth_uid);
DROP POLICY IF EXISTS "fishing_inventory_insert_own" ON public.fishing_inventory;
CREATE POLICY "fishing_inventory_insert_own" ON public.fishing_inventory
  FOR INSERT TO authenticated WITH CHECK ((select auth.uid()) = auth_uid);
DROP POLICY IF EXISTS "fishing_inventory_delete_own" ON public.fishing_inventory;
CREATE POLICY "fishing_inventory_delete_own" ON public.fishing_inventory
  FOR DELETE TO authenticated USING ((select auth.uid()) = auth_uid);

CREATE TABLE IF NOT EXISTS public.fishing_fp_ledger (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id BIGINT NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  auth_uid UUID DEFAULT auth.uid(),
  delta INTEGER NOT NULL,
  balance_after INTEGER NOT NULL CHECK (balance_after >= 0),
  reason TEXT NOT NULL,
  reference_key TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT uq_fishing_ledger_user_ref UNIQUE(user_id, reference_key)
);

CREATE INDEX IF NOT EXISTS idx_fishing_ledger_user_time
  ON public.fishing_fp_ledger(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_fishing_ledger_auth_uid
  ON public.fishing_fp_ledger(auth_uid, created_at DESC);

ALTER TABLE public.fishing_fp_ledger ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.fishing_fp_ledger FROM anon, authenticated;
GRANT SELECT, INSERT, DELETE ON TABLE public.fishing_fp_ledger TO authenticated;

DROP POLICY IF EXISTS "fishing_ledger_select_own" ON public.fishing_fp_ledger;
CREATE POLICY "fishing_ledger_select_own" ON public.fishing_fp_ledger
  FOR SELECT TO authenticated USING ((select auth.uid()) = auth_uid);
DROP POLICY IF EXISTS "fishing_ledger_insert_own" ON public.fishing_fp_ledger;
CREATE POLICY "fishing_ledger_insert_own" ON public.fishing_fp_ledger
  FOR INSERT TO authenticated WITH CHECK ((select auth.uid()) = auth_uid);
DROP POLICY IF EXISTS "fishing_ledger_delete_own" ON public.fishing_fp_ledger;
CREATE POLICY "fishing_ledger_delete_own" ON public.fishing_fp_ledger
  FOR DELETE TO authenticated USING ((select auth.uid()) = auth_uid);

-- 5. Idempotent Google OAuth 2.0 (1-Step), encrypted token storage & external_event_id sync
ALTER TABLE public.users ADD COLUMN IF NOT EXISTS google_id TEXT;
ALTER TABLE public.users ADD COLUMN IF NOT EXISTS avatar_url TEXT DEFAULT '';
ALTER TABLE public.users ADD COLUMN IF NOT EXISTS auth_provider TEXT NOT NULL DEFAULT 'local';
CREATE UNIQUE INDEX IF NOT EXISTS idx_users_google_id
  ON public.users(google_id)
  WHERE google_id IS NOT NULL;

ALTER TABLE public.schedules ADD COLUMN IF NOT EXISTS external_event_id TEXT;
CREATE UNIQUE INDEX IF NOT EXISTS idx_schedules_user_external_event
  ON public.schedules(user_id, external_event_id)
  WHERE external_event_id IS NOT NULL;

ALTER TABLE public.user_preferences ADD COLUMN IF NOT EXISTS google_access_token_enc TEXT DEFAULT '';
ALTER TABLE public.user_preferences ADD COLUMN IF NOT EXISTS google_refresh_token_enc TEXT DEFAULT '';
ALTER TABLE public.user_preferences ADD COLUMN IF NOT EXISTS google_token_expiry BIGINT;
ALTER TABLE public.user_preferences ADD COLUMN IF NOT EXISTS google_scopes TEXT DEFAULT '';
ALTER TABLE public.user_preferences ADD COLUMN IF NOT EXISTS email_notify_enabled INTEGER NOT NULL DEFAULT 1;
ALTER TABLE public.user_preferences ADD COLUMN IF NOT EXISTS email_notify_digest INTEGER NOT NULL DEFAULT 1;
ALTER TABLE public.user_preferences ADD COLUMN IF NOT EXISTS email_notify_security INTEGER NOT NULL DEFAULT 1;
