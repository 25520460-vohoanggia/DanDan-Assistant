import fs from 'node:fs';
import path from 'node:path';
import pg from 'pg';

const { Pool } = pg;

/**
 * Converts `?` placeholders outside single-quoted SQL literals into PostgreSQL `$1, $2, ...`.
 */
function toPgPlaceholders(sql) {
  let index = 0;
  let inSingleQuote = false;
  let out = '';

  for (let i = 0; i < sql.length; i += 1) {
    const ch = sql[i];
    if (ch === "'" && sql[i - 1] !== '\\') {
      inSingleQuote = !inSingleQuote;
      out += ch;
    } else if (ch === '?' && !inSingleQuote) {
      index += 1;
      out += `$${index}`;
    } else {
      out += ch;
    }
  }
  return out;
}

const SQLITE_SCHEMA = `
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    email TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL DEFAULT '',
    full_name TEXT NOT NULL,
    google_id TEXT,
    avatar_url TEXT DEFAULT '',
    auth_provider TEXT NOT NULL DEFAULT 'local',
    city TEXT NOT NULL DEFAULT 'Ho Chi Minh City',
    latitude REAL NOT NULL DEFAULT 10.8231,
    longitude REAL NOT NULL DEFAULT 106.6297,
    google_calendar_connected INTEGER NOT NULL DEFAULT 0,
    google_refresh_token TEXT,
    google_access_token TEXT,
    google_token_expiry INTEGER,
    google_calendar_id TEXT DEFAULT 'primary',
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  );

  CREATE UNIQUE INDEX IF NOT EXISTS idx_users_google_id
    ON users(google_id)
    WHERE google_id IS NOT NULL;

  CREATE TABLE IF NOT EXISTS schedules (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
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
    external_event_id TEXT,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE UNIQUE INDEX IF NOT EXISTS idx_schedules_user_external
    ON schedules(user_id, source, external_id)
    WHERE external_id IS NOT NULL;

  CREATE UNIQUE INDEX IF NOT EXISTS idx_schedules_user_external_event
    ON schedules(user_id, external_event_id)
    WHERE external_event_id IS NOT NULL;

  CREATE TABLE IF NOT EXISTS timers (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    label TEXT NOT NULL,
    duration_seconds INTEGER NOT NULL,
    target_time TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'running',
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS sync_logs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    provider TEXT NOT NULL,
    status TEXT NOT NULL,
    synced_count INTEGER NOT NULL DEFAULT 0,
    message TEXT DEFAULT '',
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS news_items (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    auth_uid TEXT,
    title TEXT NOT NULL,
    source TEXT NOT NULL DEFAULT '',
    url TEXT NOT NULL DEFAULT '',
    category TEXT NOT NULL DEFAULT 'general',
    summary TEXT NOT NULL DEFAULT '',
    ai_highlights TEXT NOT NULL DEFAULT '[]',
    is_saved INTEGER NOT NULL DEFAULT 0,
    expires_at TEXT NOT NULL,
    fetched_at TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE INDEX IF NOT EXISTS idx_news_items_user_expires
    ON news_items(user_id, is_saved, expires_at);

  CREATE INDEX IF NOT EXISTS idx_news_items_user_fetched
    ON news_items(user_id, fetched_at DESC);

  CREATE TABLE IF NOT EXISTS email_messages (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    auth_uid TEXT,
    external_id TEXT,
    sender TEXT NOT NULL DEFAULT '',
    subject TEXT NOT NULL DEFAULT '',
    snippet TEXT NOT NULL DEFAULT '',
    body TEXT NOT NULL DEFAULT '',
    category TEXT NOT NULL DEFAULT 'Khác',
    priority TEXT NOT NULL DEFAULT 'normal',
    extracted_event_json TEXT,
    proposal_status TEXT NOT NULL DEFAULT 'none',
    linked_schedule_id INTEGER,
    is_archived INTEGER NOT NULL DEFAULT 0,
    received_at TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (linked_schedule_id) REFERENCES schedules(id) ON DELETE SET NULL
  );

  CREATE UNIQUE INDEX IF NOT EXISTS idx_email_messages_user_external
    ON email_messages(user_id, external_id)
    WHERE external_id IS NOT NULL;

  CREATE INDEX IF NOT EXISTS idx_email_messages_user_status
    ON email_messages(user_id, proposal_status, received_at DESC);

  CREATE TABLE IF NOT EXISTS user_preferences (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL UNIQUE,
    auth_uid TEXT,
    news_topics TEXT NOT NULL DEFAULT '["tech","vietnam","business","world"]',
    custom_rss_feeds TEXT NOT NULL DEFAULT '[]',
    imap_provider TEXT NOT NULL DEFAULT 'gmail',
    imap_host TEXT NOT NULL DEFAULT '',
    imap_port INTEGER NOT NULL DEFAULT 993,
    imap_user TEXT NOT NULL DEFAULT '',
    imap_pass_enc TEXT NOT NULL DEFAULT '',
    imap_use_tls INTEGER NOT NULL DEFAULT 1,
    imap_last_sync_at TEXT,
    imap_last_error TEXT DEFAULT '',
    google_access_token_enc TEXT DEFAULT '',
    google_refresh_token_enc TEXT DEFAULT '',
    google_token_expiry INTEGER,
    google_scopes TEXT DEFAULT '',
    email_notify_enabled INTEGER NOT NULL DEFAULT 1,
    email_notify_digest INTEGER NOT NULL DEFAULT 1,
    email_notify_security INTEGER NOT NULL DEFAULT 1,
    updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS finance_transactions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    auth_uid TEXT,
    platform TEXT NOT NULL DEFAULT 'other',
    type TEXT NOT NULL DEFAULT 'expense',
    amount REAL NOT NULL DEFAULT 0,
    currency TEXT NOT NULL DEFAULT 'VND',
    category TEXT NOT NULL DEFAULT 'Khác',
    description TEXT NOT NULL DEFAULT '',
    transaction_time TEXT NOT NULL,
    source TEXT NOT NULL DEFAULT 'manual',
    raw_notification TEXT DEFAULT '',
    is_flagged INTEGER NOT NULL DEFAULT 0,
    note TEXT DEFAULT '',
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE INDEX IF NOT EXISTS idx_finance_user_time
    ON finance_transactions(user_id, transaction_time DESC);

  CREATE INDEX IF NOT EXISTS idx_finance_user_platform
    ON finance_transactions(user_id, platform, type);

  CREATE TABLE IF NOT EXISTS health_logs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    auth_uid TEXT,
    log_date TEXT NOT NULL,
    sleep_hours REAL NOT NULL DEFAULT 7.0,
    sleep_quality TEXT NOT NULL DEFAULT 'good',
    steps INTEGER NOT NULL DEFAULT 0,
    energy_score INTEGER NOT NULL DEFAULT 80,
    water_ml INTEGER NOT NULL DEFAULT 2000,
    notes TEXT DEFAULT '',
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    UNIQUE(user_id, log_date)
  );

  CREATE INDEX IF NOT EXISTS idx_health_user_date
    ON health_logs(user_id, log_date DESC);

  CREATE TABLE IF NOT EXISTS personal_notes (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    auth_uid TEXT,
    title TEXT NOT NULL,
    content TEXT NOT NULL DEFAULT '',
    category TEXT NOT NULL DEFAULT 'personal',
    due_at TEXT,
    is_pinned INTEGER NOT NULL DEFAULT 0,
    is_done INTEGER NOT NULL DEFAULT 0,
    tags TEXT NOT NULL DEFAULT '[]',
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE INDEX IF NOT EXISTS idx_notes_user_pinned_updated
    ON personal_notes(user_id, is_pinned DESC, updated_at DESC);

  CREATE TABLE IF NOT EXISTS fishing_profiles (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL UNIQUE,
    auth_uid TEXT,
    character_gender TEXT NOT NULL DEFAULT 'female',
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
    equipped_items TEXT NOT NULL DEFAULT '{}',
    achievements TEXT NOT NULL DEFAULT '[]',
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS fishing_sessions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    auth_uid TEXT,
    mode TEXT NOT NULL DEFAULT 'focus',
    label TEXT NOT NULL DEFAULT 'Phiên tập trung',
    duration_seconds INTEGER NOT NULL DEFAULT 1500,
    status TEXT NOT NULL DEFAULT 'running',
    accumulated_seconds INTEGER NOT NULL DEFAULT 0,
    started_at TEXT NOT NULL,
    last_resumed_at TEXT NOT NULL,
    paused_at TEXT,
    completed_at TEXT,
    is_interrupted INTEGER NOT NULL DEFAULT 0,
    interrupt_reason TEXT DEFAULT '',
    reward_eligible INTEGER NOT NULL DEFAULT 1,
    reward_claimed INTEGER NOT NULL DEFAULT 0,
    fp_awarded INTEGER NOT NULL DEFAULT 0,
    last_caught_minute INTEGER NOT NULL DEFAULT 0,
    temp_catches TEXT NOT NULL DEFAULT '[]',
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE INDEX IF NOT EXISTS idx_fishing_sessions_user_status
    ON fishing_sessions(user_id, status, created_at DESC);

  CREATE TABLE IF NOT EXISTS fishing_catches (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    auth_uid TEXT,
    session_id INTEGER,
    item_key TEXT NOT NULL,
    item_name TEXT NOT NULL,
    category TEXT NOT NULL DEFAULT 'item',
    rarity TEXT NOT NULL DEFAULT 'common',
    caught_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (session_id) REFERENCES fishing_sessions(id) ON DELETE SET NULL
  );

  CREATE INDEX IF NOT EXISTS idx_fishing_catches_user_time
    ON fishing_catches(user_id, caught_at DESC);

  CREATE TABLE IF NOT EXISTS fishing_inventory (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    auth_uid TEXT,
    item_id TEXT NOT NULL,
    category TEXT NOT NULL,
    purchased_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    UNIQUE(user_id, item_id)
  );

  CREATE TABLE IF NOT EXISTS fishing_fp_ledger (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    auth_uid TEXT,
    delta INTEGER NOT NULL,
    balance_after INTEGER NOT NULL CHECK (balance_after >= 0),
    reason TEXT NOT NULL,
    reference_key TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    UNIQUE(user_id, reference_key)
  );

  CREATE INDEX IF NOT EXISTS idx_fishing_ledger_user_time
    ON fishing_fp_ledger(user_id, created_at DESC);
`;

const POSTGRES_SCHEMA = `
  CREATE TABLE IF NOT EXISTS public.users (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    email TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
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

  ALTER TABLE public.schedules
    ADD COLUMN IF NOT EXISTS priority TEXT NOT NULL DEFAULT 'other';
  ALTER TABLE public.schedules
    ADD COLUMN IF NOT EXISTS end_time TEXT;

  CREATE UNIQUE INDEX IF NOT EXISTS idx_schedules_user_external
    ON public.schedules(user_id, source, external_id)
    WHERE external_id IS NOT NULL;

  CREATE INDEX IF NOT EXISTS idx_schedules_user_upcoming
    ON public.schedules(user_id, is_completed, start_time);

  CREATE TABLE IF NOT EXISTS public.timers (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    user_id BIGINT NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
    label TEXT NOT NULL,
    duration_seconds INTEGER NOT NULL,
    target_time TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'running',
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
  );

  CREATE INDEX IF NOT EXISTS idx_timers_user_status
    ON public.timers(user_id, status, created_at DESC);

  CREATE TABLE IF NOT EXISTS public.sync_logs (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    user_id BIGINT NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
    provider TEXT NOT NULL,
    status TEXT NOT NULL,
    synced_count INTEGER NOT NULL DEFAULT 0,
    message TEXT DEFAULT '',
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
  );

  CREATE INDEX IF NOT EXISTS idx_sync_logs_user_created
    ON public.sync_logs(user_id, created_at DESC);

  CREATE TABLE IF NOT EXISTS public.news_items (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    user_id BIGINT NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
    auth_uid UUID,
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

  CREATE TABLE IF NOT EXISTS public.email_messages (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    user_id BIGINT NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
    auth_uid UUID,
    external_id TEXT,
    sender TEXT NOT NULL DEFAULT '',
    subject TEXT NOT NULL DEFAULT '',
    snippet TEXT NOT NULL DEFAULT '',
    body TEXT NOT NULL DEFAULT '',
    category TEXT NOT NULL DEFAULT 'Khác',
    priority TEXT NOT NULL DEFAULT 'normal',
    extracted_event_json JSONB,
    proposal_status TEXT NOT NULL DEFAULT 'none',
    linked_schedule_id BIGINT REFERENCES public.schedules(id) ON DELETE SET NULL,
    is_archived INTEGER NOT NULL DEFAULT 0,
    received_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
  );

  ALTER TABLE public.email_messages
    ADD COLUMN IF NOT EXISTS is_archived INTEGER NOT NULL DEFAULT 0;

  CREATE UNIQUE INDEX IF NOT EXISTS idx_email_messages_user_external
    ON public.email_messages(user_id, external_id)
    WHERE external_id IS NOT NULL;

  CREATE INDEX IF NOT EXISTS idx_email_messages_user_status
    ON public.email_messages(user_id, proposal_status, received_at DESC);

  CREATE INDEX IF NOT EXISTS idx_email_messages_linked_schedule
    ON public.email_messages(linked_schedule_id)
    WHERE linked_schedule_id IS NOT NULL;

  CREATE TABLE IF NOT EXISTS public.user_preferences (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    user_id BIGINT NOT NULL UNIQUE REFERENCES public.users(id) ON DELETE CASCADE,
    auth_uid UUID,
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

  ALTER TABLE public.schedules
    ADD COLUMN IF NOT EXISTS priority TEXT NOT NULL DEFAULT 'other';
  ALTER TABLE public.schedules
    ADD COLUMN IF NOT EXISTS end_time TEXT;

  CREATE INDEX IF NOT EXISTS idx_user_preferences_auth_uid
    ON public.user_preferences(auth_uid);

  CREATE TABLE IF NOT EXISTS public.finance_transactions (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    user_id BIGINT NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
    auth_uid UUID,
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

  CREATE TABLE IF NOT EXISTS public.health_logs (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    user_id BIGINT NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
    auth_uid UUID,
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

  CREATE TABLE IF NOT EXISTS public.personal_notes (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    user_id BIGINT NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
    auth_uid UUID,
    title TEXT NOT NULL,
    content TEXT NOT NULL DEFAULT '',
    category TEXT NOT NULL DEFAULT 'personal',
    due_at TIMESTAMPTZ,
    is_pinned INTEGER NOT NULL DEFAULT 0,
    is_done INTEGER NOT NULL DEFAULT 0,
    tags JSONB NOT NULL DEFAULT '[]'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
  );

  CREATE INDEX IF NOT EXISTS idx_notes_user_pinned_updated
    ON public.personal_notes(user_id, is_pinned DESC, updated_at DESC);

  CREATE TABLE IF NOT EXISTS public.fishing_profiles (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    user_id BIGINT NOT NULL UNIQUE REFERENCES public.users(id) ON DELETE CASCADE,
    auth_uid UUID,
    character_gender TEXT NOT NULL DEFAULT 'female',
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

  CREATE TABLE IF NOT EXISTS public.fishing_sessions (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    user_id BIGINT NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
    auth_uid UUID,
    mode TEXT NOT NULL DEFAULT 'focus',
    label TEXT NOT NULL DEFAULT 'Phiên tập trung',
    duration_seconds INTEGER NOT NULL DEFAULT 1500,
    status TEXT NOT NULL DEFAULT 'running',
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

  CREATE TABLE IF NOT EXISTS public.fishing_catches (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    user_id BIGINT NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
    auth_uid UUID,
    session_id BIGINT REFERENCES public.fishing_sessions(id) ON DELETE SET NULL,
    item_key TEXT NOT NULL,
    item_name TEXT NOT NULL,
    category TEXT NOT NULL DEFAULT 'item',
    rarity TEXT NOT NULL DEFAULT 'common',
    caught_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
  );

  CREATE INDEX IF NOT EXISTS idx_fishing_catches_user_time
    ON public.fishing_catches(user_id, caught_at DESC);

  CREATE TABLE IF NOT EXISTS public.fishing_inventory (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    user_id BIGINT NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
    auth_uid UUID,
    item_id TEXT NOT NULL,
    category TEXT NOT NULL,
    purchased_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(user_id, item_id)
  );

  CREATE TABLE IF NOT EXISTS public.fishing_fp_ledger (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    user_id BIGINT NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
    auth_uid UUID,
    delta INTEGER NOT NULL,
    balance_after INTEGER NOT NULL CHECK (balance_after >= 0),
    reason TEXT NOT NULL,
    reference_key TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(user_id, reference_key)
  );

  CREATE INDEX IF NOT EXISTS idx_fishing_ledger_user_time
    ON public.fishing_fp_ledger(user_id, created_at DESC);

  ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
  ALTER TABLE public.schedules ENABLE ROW LEVEL SECURITY;
  ALTER TABLE public.timers ENABLE ROW LEVEL SECURITY;
  ALTER TABLE public.sync_logs ENABLE ROW LEVEL SECURITY;
  ALTER TABLE public.news_items ENABLE ROW LEVEL SECURITY;
  ALTER TABLE public.email_messages ENABLE ROW LEVEL SECURITY;
  ALTER TABLE public.user_preferences ENABLE ROW LEVEL SECURITY;
  ALTER TABLE public.finance_transactions ENABLE ROW LEVEL SECURITY;
  ALTER TABLE public.health_logs ENABLE ROW LEVEL SECURITY;
  ALTER TABLE public.personal_notes ENABLE ROW LEVEL SECURITY;
  ALTER TABLE public.fishing_profiles ENABLE ROW LEVEL SECURITY;
  ALTER TABLE public.fishing_sessions ENABLE ROW LEVEL SECURITY;
  ALTER TABLE public.fishing_catches ENABLE ROW LEVEL SECURITY;
  ALTER TABLE public.fishing_inventory ENABLE ROW LEVEL SECURITY;
  ALTER TABLE public.fishing_fp_ledger ENABLE ROW LEVEL SECURITY;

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
`;

/**
 * Parses a PostgreSQL URI cleanly even when the password contains unescaped
 * special characters like `@`, `#`, `?`, `%`, or `:`.
 */
export function parsePostgresConfig(rawUrl) {
  let cleaned = String(rawUrl || '').trim();
  if (
    (cleaned.startsWith('"') && cleaned.endsWith('"')) ||
    (cleaned.startsWith("'") && cleaned.endsWith("'"))
  ) {
    cleaned = cleaned.slice(1, -1).trim();
  }

  const schemeMatch = cleaned.match(/^postgres(?:ql)?:\/\/(.*)$/i);
  if (!schemeMatch) {
    throw new Error('DATABASE_URL phải bắt đầu bằng postgresql:// hoặc postgres://');
  }

  const rest = schemeMatch[1];
  const atIndex = rest.lastIndexOf('@');
  if (atIndex === -1) {
    throw new Error('DATABASE_URL thiếu dấu @ ngăn cách mật khẩu và máy chủ.');
  }

  const userInfo = rest.slice(0, atIndex);
  const hostAndDb = rest.slice(atIndex + 1);
  const colonIndex = userInfo.indexOf(':');
  if (colonIndex === -1) {
    throw new Error('DATABASE_URL thiếu mật khẩu sau tên user.');
  }

  const user = decodeURIComponent(userInfo.slice(0, colonIndex));
  const rawPassword = userInfo.slice(colonIndex + 1);
  let password = rawPassword;
  try {
    password = decodeURIComponent(rawPassword);
  } catch {
    password = rawPassword;
  }

  if (/^\[.*\]$/.test(password) || password === 'YOUR-PASSWORD') {
    throw new Error('Bạn chưa thay thế [YOUR-PASSWORD] bằng mật khẩu thật (và nhớ bỏ dấu ngoặc vuông [ ]).');
  }

  const [authority, dbPart = 'postgres'] = hostAndDb.split('/');
  const [databaseRaw, queryRaw] = dbPart.split('?');
  const database = databaseRaw || 'postgres';

  const lastColon = authority.lastIndexOf(':');
  const host = lastColon !== -1 ? authority.slice(0, lastColon) : authority;
  const port = lastColon !== -1 ? Number(authority.slice(lastColon + 1)) || 5432 : 5432;

  const isLocalhost = host === 'localhost' || host === '127.0.0.1';
  const ssl = queryRaw?.includes('sslmode=disable') || isLocalhost ? false : { rejectUnauthorized: false };

  return { user, password, host, port, database, ssl };
}

const pgPoolInitCache = new Map();

/**
 * Initializes either Supabase PostgreSQL (when databaseUrl is provided)
 * or local SQLite (fallback for offline/testing).
 */
export async function initDatabase({ databaseUrl, dbPath = './data/life_os.db' } = {}) {
  const connStr = String(databaseUrl || '').trim();
  const isVercel = process.env.VERCEL === '1' || process.env.VERCEL === 'true';

  if (isVercel && !connStr) {
    throw new Error('Không cho phép fallback về SQLite trên Vercel khi thiếu DATABASE_URL.');
  }

  if (connStr) {
    if (pgPoolInitCache.has(connStr)) {
      return pgPoolInitCache.get(connStr);
    }

    const initPromise = (async () => {
      const pgConfig = {
        ...parsePostgresConfig(connStr),
        max: 5,
        idleTimeoutMillis: 10_000,
        connectionTimeoutMillis: 8_000
      };
      const pool = new Pool(pgConfig);

      try {
        if (!isVercel || process.env.FORCE_SCHEMA_SYNC === 'true') {
          await pool.query(POSTGRES_SCHEMA);
        }
      } catch (err) {
        await pool.end().catch(() => {});
        const isTenantNotFound = String(err.message || '').toLowerCase().includes('tenant');
        const hint = isTenantNotFound
          ? 'Lỗi "tenant/user not found" thường do sai cụm host Pooler (ví dụ ghi nhầm aws-0 thay vì aws-1). Hãy vào Supabase Dashboard -> Connect -> Session pooler và copy NGUYÊN VĂN chuỗi URI của project.'
          : 'Hãy kiểm tra lại DATABASE_URL trong backend/.env (nên dùng Session Pooler URI và mã hóa ký tự đặc biệt trong mật khẩu nếu có).';
        throw new Error(`Không kết nối được Supabase/PostgreSQL (${err.message}). ${hint}`);
      }

      return {
        dialect: 'postgres',
        async get(sql, params = []) {
          const res = await pool.query(toPgPlaceholders(sql), params);
          return res.rows[0] || null;
        },
        async all(sql, params = []) {
          const res = await pool.query(toPgPlaceholders(sql), params);
          return res.rows;
        },
        async run(sql, params = []) {
          const res = await pool.query(toPgPlaceholders(sql), params);
          return {
            changes: res.rowCount ?? 0,
            lastInsertRowid: res.rows?.[0]?.id ?? null
          };
        },
        async close() {
          pgPoolInitCache.delete(connStr);
          await pool.end();
        }
      };
    })();

    pgPoolInitCache.set(connStr, initPromise);
    try {
      return await initPromise;
    } catch (err) {
      pgPoolInitCache.delete(connStr);
      throw err;
    }
  }

  let DatabaseSync;
  try {
    ({ DatabaseSync } = await import('node:sqlite'));
  } catch {
    throw new Error(
      `Phiên bản Node.js hiện tại (${process.version}) chưa hỗ trợ node:sqlite. ` +
        'Hãy dùng Node.js >= 22.5 hoặc điền DATABASE_URL (Supabase) vào backend/.env.'
    );
  }

  if (dbPath !== ':memory:') {
    const dir = path.dirname(dbPath);
    fs.mkdirSync(dir, { recursive: true });
  }

  const sqlite = new DatabaseSync(dbPath);
  sqlite.exec('PRAGMA foreign_keys = ON;');
  sqlite.exec('PRAGMA journal_mode = WAL;');
  sqlite.exec(SQLITE_SCHEMA);

  const emailColumns = sqlite.prepare('PRAGMA table_info(email_messages)').all();
  if (!emailColumns.some((col) => col.name === 'is_archived')) {
    sqlite.exec('ALTER TABLE email_messages ADD COLUMN is_archived INTEGER NOT NULL DEFAULT 0;');
  }

  const scheduleColumns = sqlite.prepare('PRAGMA table_info(schedules)').all();
  if (!scheduleColumns.some((col) => col.name === 'end_time')) {
    try {
      sqlite.exec('ALTER TABLE schedules ADD COLUMN end_time TEXT;');
    } catch {
      // Safe no-op if column already added concurrently
    }
  }
  if (!scheduleColumns.some((col) => col.name === 'priority')) {
    sqlite.exec("ALTER TABLE schedules ADD COLUMN priority TEXT NOT NULL DEFAULT 'other';");
  }
  if (!scheduleColumns.some((col) => col.name === 'external_event_id')) {
    sqlite.exec('ALTER TABLE schedules ADD COLUMN external_event_id TEXT;');
  }
  sqlite.exec(
    'CREATE UNIQUE INDEX IF NOT EXISTS idx_schedules_user_external_event ON schedules(user_id, external_event_id) WHERE external_event_id IS NOT NULL;'
  );

  const userColumns = sqlite.prepare('PRAGMA table_info(users)').all();
  if (!userColumns.some((col) => col.name === 'google_id')) {
    sqlite.exec('ALTER TABLE users ADD COLUMN google_id TEXT;');
  }
  if (!userColumns.some((col) => col.name === 'avatar_url')) {
    sqlite.exec("ALTER TABLE users ADD COLUMN avatar_url TEXT DEFAULT '';");
  }
  if (!userColumns.some((col) => col.name === 'auth_provider')) {
    sqlite.exec("ALTER TABLE users ADD COLUMN auth_provider TEXT NOT NULL DEFAULT 'local';");
  }
  sqlite.exec(
    'CREATE UNIQUE INDEX IF NOT EXISTS idx_users_google_id ON users(google_id) WHERE google_id IS NOT NULL;'
  );

  const prefColumns = sqlite.prepare('PRAGMA table_info(user_preferences)').all();
  if (!prefColumns.some((col) => col.name === 'google_access_token_enc')) {
    sqlite.exec("ALTER TABLE user_preferences ADD COLUMN google_access_token_enc TEXT DEFAULT '';");
  }
  if (!prefColumns.some((col) => col.name === 'google_refresh_token_enc')) {
    sqlite.exec("ALTER TABLE user_preferences ADD COLUMN google_refresh_token_enc TEXT DEFAULT '';");
  }
  if (!prefColumns.some((col) => col.name === 'google_token_expiry')) {
    sqlite.exec('ALTER TABLE user_preferences ADD COLUMN google_token_expiry INTEGER;');
  }
  if (!prefColumns.some((col) => col.name === 'google_scopes')) {
    sqlite.exec("ALTER TABLE user_preferences ADD COLUMN google_scopes TEXT DEFAULT '';");
  }
  if (!prefColumns.some((col) => col.name === 'email_notify_enabled')) {
    sqlite.exec('ALTER TABLE user_preferences ADD COLUMN email_notify_enabled INTEGER NOT NULL DEFAULT 1;');
  }
  if (!prefColumns.some((col) => col.name === 'email_notify_digest')) {
    sqlite.exec('ALTER TABLE user_preferences ADD COLUMN email_notify_digest INTEGER NOT NULL DEFAULT 1;');
  }
  if (!prefColumns.some((col) => col.name === 'email_notify_security')) {
    sqlite.exec('ALTER TABLE user_preferences ADD COLUMN email_notify_security INTEGER NOT NULL DEFAULT 1;');
  }

  const financeColumns = sqlite.prepare('PRAGMA table_info(finance_transactions)').all();
  if (!financeColumns.some((col) => col.name === 'is_flagged')) {
    sqlite.exec('ALTER TABLE finance_transactions ADD COLUMN is_flagged INTEGER NOT NULL DEFAULT 0;');
  }
  if (!financeColumns.some((col) => col.name === 'note')) {
    sqlite.exec("ALTER TABLE finance_transactions ADD COLUMN note TEXT DEFAULT '';");
  }

  const fishingProfileCols = sqlite.prepare('PRAGMA table_info(fishing_profiles)').all();
  if (!fishingProfileCols.some((col) => col.name === 'daily_streak')) {
    sqlite.exec('ALTER TABLE fishing_profiles ADD COLUMN daily_streak INTEGER NOT NULL DEFAULT 0;');
  }
  if (!fishingProfileCols.some((col) => col.name === 'last_focus_date')) {
    sqlite.exec('ALTER TABLE fishing_profiles ADD COLUMN last_focus_date TEXT;');
  }

  return {
    dialect: 'sqlite',
    async get(sql, params = []) {
      return sqlite.prepare(sql).get(...params) || null;
    },
    async all(sql, params = []) {
      return sqlite.prepare(sql).all(...params);
    },
    async run(sql, params = []) {
      const info = sqlite.prepare(sql).run(...params);
      return {
        changes: Number(info.changes ?? 0),
        lastInsertRowid: Number(info.lastInsertRowid ?? 0)
      };
    },
    async close() {
      sqlite.close();
    }
  };
}
