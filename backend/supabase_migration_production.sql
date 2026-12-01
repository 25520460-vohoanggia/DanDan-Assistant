-- Idempotent Production Migration for DanDan / Life OS Workspace (MoMo Tech Contest 2026)
-- Safe to run repeatedly in Supabase SQL Editor without dropping existing data.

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
