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
    password_hash TEXT NOT NULL,
    full_name TEXT NOT NULL,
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

  CREATE TABLE IF NOT EXISTS schedules (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    title TEXT NOT NULL,
    description TEXT DEFAULT '',
    start_time TEXT NOT NULL,
    end_time TEXT,
    category TEXT NOT NULL DEFAULT 'personal',
    is_completed INTEGER NOT NULL DEFAULT 0,
    reminder_minutes INTEGER NOT NULL DEFAULT 15,
    source TEXT NOT NULL DEFAULT 'local',
    external_id TEXT,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE UNIQUE INDEX IF NOT EXISTS idx_schedules_user_external
    ON schedules(user_id, source, external_id)
    WHERE external_id IS NOT NULL;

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

  ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
  ALTER TABLE public.schedules ENABLE ROW LEVEL SECURITY;
  ALTER TABLE public.timers ENABLE ROW LEVEL SECURITY;
  ALTER TABLE public.sync_logs ENABLE ROW LEVEL SECURITY;
`;

/**
 * Initializes either Supabase PostgreSQL (when databaseUrl is provided)
 * or local SQLite (fallback for offline/testing).
 */
export async function initDatabase({ databaseUrl, dbPath = './data/life_os.db' } = {}) {
  const connStr = String(databaseUrl || '').trim();

  if (connStr) {
    const isLocalhost = connStr.includes('localhost') || connStr.includes('127.0.0.1');
    const pool = new Pool({
      connectionString: connStr,
      ssl: isLocalhost ? false : { rejectUnauthorized: false }
    });

    try {
      await pool.query(POSTGRES_SCHEMA);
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
        await pool.end();
      }
    };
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
