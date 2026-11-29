import express from 'express';
import cors from 'cors';
import { initDatabase } from './db.js';
import { createAuthMiddleware } from './middleware/auth.js';
import { createAuthRouter } from './routes/auth.js';
import { createSchedulesRouter } from './routes/schedules.js';
import { createTimersRouter } from './routes/timers.js';
import { createWeatherRouter } from './routes/weather.js';
import { createCalendarRouter } from './routes/calendar.js';
import { createNewsRouter } from './routes/news.js';
import { createEmailsRouter } from './routes/emails.js';
import { createFinanceRouter } from './routes/finance.js';
import { createHealthRouter } from './routes/health.js';
import { createStage2Scheduler } from './services/schedulerService.js';
import {
  createSqlStore,
  createSupabaseApiStore,
  DEFAULT_SUPABASE_PUBLISHABLE_KEY,
  DEFAULT_SUPABASE_URL
} from './store.js';

export async function createApp({
  databaseUrl = process.env.DATABASE_URL || process.env.POSTGRES_URL || process.env.SUPABASE_DATABASE_URL || '',
  supabaseUrl = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || DEFAULT_SUPABASE_URL,
  supabaseKey = process.env.SUPABASE_PUBLISHABLE_KEY || process.env.SUPABASE_ANON_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || DEFAULT_SUPABASE_PUBLISHABLE_KEY,
  useLocalSqlite = process.env.USE_LOCAL_SQLITE === 'true',
  dbPath = process.env.DB_PATH || (process.env.VERCEL ? '/tmp/life_os.db' : './data/life_os.db'),
  jwtSecret = process.env.JWT_SECRET || 'dev-secret-change-me',
  mountFrontend = null
} = {}) {
  let store;
  if (databaseUrl.trim()) {
    try {
      const db = await initDatabase({ databaseUrl, dbPath });
      store = createSqlStore(db);
    } catch (err) {
      console.warn('[Database Fallback] Failed connecting PostgreSQL DATABASE_URL:', err.message);
      if (!useLocalSqlite && supabaseUrl.trim() && supabaseKey.trim()) {
        console.info('[Database Fallback] Gracefully falling back to Supabase API Store.');
        store = createSupabaseApiStore({ supabaseUrl: supabaseUrl.trim(), supabaseKey: supabaseKey.trim() });
      } else {
        console.info('[Database Fallback] Gracefully falling back to SQLite Store.');
        const db = await initDatabase({ databaseUrl: '', dbPath });
        store = createSqlStore(db);
      }
    }
  } else if (!useLocalSqlite && supabaseUrl.trim() && supabaseKey.trim()) {
    store = createSupabaseApiStore({ supabaseUrl: supabaseUrl.trim(), supabaseKey: supabaseKey.trim() });
  } else {
    const db = await initDatabase({ databaseUrl: '', dbPath });
    store = createSqlStore(db);
  }

  const requireAuth = createAuthMiddleware(store, jwtSecret);
  const scheduler = createStage2Scheduler({ store });

  const app = express();
  app.use(cors());
  app.use(express.json({ limit: '2mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      stage: 3,
      service: 'life-os-backend',
      database: store.mode,
      scheduler: scheduler.getStatus(),
      timestamp: new Date().toISOString()
    });
  });

  app.use('/api/auth', createAuthRouter(store, jwtSecret, requireAuth));
  app.use('/api/schedules', createSchedulesRouter(store, requireAuth));
  app.use('/api/timers', createTimersRouter(store, requireAuth));
  app.use('/api/weather', createWeatherRouter(store, requireAuth));
  app.use('/api/calendar', createCalendarRouter(store, jwtSecret, requireAuth));
  app.use('/api/news', createNewsRouter(store, requireAuth, scheduler));
  app.use('/api/emails', createEmailsRouter(store, requireAuth));
  app.use('/api/finance', createFinanceRouter(store, requireAuth));
  app.use('/api/health-lifestyle', createHealthRouter(store, requireAuth));

  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'API endpoint không tồn tại.' });
  });

  if (typeof mountFrontend === 'function') {
    await mountFrontend(app);
  }

  app.use((err, _req, res, _next) => {
    console.error('Unhandled error:', err);
    res.status(500).json({ error: err.message || 'Lỗi hệ thống nội bộ.' });
  });

  return { app, db: store, scheduler };
}
