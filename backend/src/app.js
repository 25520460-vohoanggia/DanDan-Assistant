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
import { createNotesRouter } from './routes/notes.js';
import { createAiRouter } from './routes/ai.js';
import { createDemoRouter } from './routes/demo.js';
import { createWorkspaceRouter } from './routes/workspace.js';
import { createBriefRouter } from './routes/brief.js';
import { createFishingRouter } from './routes/fishing.js';
import { createNotificationsRouter } from './routes/notifications.js';
import { createStage2Scheduler } from './services/schedulerService.js';
import {
  createSqlStore,
  createSupabaseApiStore
} from './store.js';

export async function createApp({
  databaseUrl = process.env.DATABASE_URL || process.env.POSTGRES_URL || process.env.SUPABASE_DATABASE_URL || '',
  supabaseUrl = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || '',
  supabaseKey = process.env.SUPABASE_PUBLISHABLE_KEY || process.env.SUPABASE_ANON_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '',
  supabaseServiceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY || '',
  useLocalSqlite = process.env.USE_LOCAL_SQLITE === 'true',
  dbPath = process.env.DB_PATH || './data/life_os.db',
  jwtSecret = process.env.JWT_SECRET || 'dev-secret-change-me',
  mountFrontend = null
} = {}) {
  const isVercel = process.env.VERCEL === '1' || process.env.VERCEL === 'true';
  const allowLocalSqlite = Boolean(useLocalSqlite) && !isVercel;

  if (!process.env.JWT_SECRET && jwtSecret === 'dev-secret-change-me') {
    if (isVercel && (Boolean(databaseUrl.trim()) || !supabaseUrl.trim())) {
      throw new Error('JWT_SECRET phải được cấu hình trong môi trường Vercel Production.');
    }
    if (process.env.NODE_ENV !== 'test') {
      console.warn('[Security] JWT_SECRET chưa được cấu hình — đang dùng khóa tạm cho môi trường local dev.');
    }
  }

  let store;
  if (!allowLocalSqlite && databaseUrl.trim()) {
    try {
      const db = await initDatabase({ databaseUrl, dbPath });
      store = createSqlStore(db);
    } catch (err) {
      console.warn('[Database Fallback] Failed connecting PostgreSQL DATABASE_URL:', err.message);
      if (supabaseUrl.trim() && supabaseKey.trim()) {
        console.info('[Database Fallback] Gracefully falling back to Supabase API Store.');
        store = createSupabaseApiStore({
          supabaseUrl: supabaseUrl.trim(),
          supabaseKey: supabaseKey.trim(),
          serviceRoleKey: String(supabaseServiceRoleKey || '').trim()
        });
      } else if (!isVercel) {
        console.info('[Database Fallback] Falling back to local SQLite Store.');
        const db = await initDatabase({ databaseUrl: '', dbPath });
        store = createSqlStore(db);
      } else {
        throw new Error('Không thể kết nối cơ sở dữ liệu Cloud (Supabase/PostgreSQL) trên Vercel: ' + err.message);
      }
    }
  } else if (!allowLocalSqlite && supabaseUrl.trim() && supabaseKey.trim()) {
    store = createSupabaseApiStore({
      supabaseUrl: supabaseUrl.trim(),
      supabaseKey: supabaseKey.trim(),
      serviceRoleKey: String(supabaseServiceRoleKey || '').trim()
    });
  } else if (isVercel) {
    throw new Error('Thiếu cấu hình DATABASE_URL hoặc SUPABASE_URL + SUPABASE_PUBLISHABLE_KEY (hoặc SUPABASE_ANON_KEY) trên Vercel.');
  } else {
    const db = await initDatabase({ databaseUrl: '', dbPath });
    store = createSqlStore(db);
  }

  const requireAuth = createAuthMiddleware(store, jwtSecret);
  const scheduler = createStage2Scheduler({ store });

  const app = express();
  const configuredOrigins = new Set(
    [
      'https://dandanait.vercel.app',
      'http://localhost:4000',
      'http://127.0.0.1:4000',
      'http://localhost:5173',
      'http://127.0.0.1:5173',
      process.env.APP_BASE_URL,
      process.env.FRONTEND_URL
    ]
      .filter(Boolean)
      .map((u) => String(u).trim().replace(/\/+$/, ''))
  );
  app.use(
    cors({
      origin(origin, callback) {
        if (!origin) return callback(null, true);
        const normalized = origin.trim().replace(/\/+$/, '');
        if (
          configuredOrigins.has(normalized) ||
          /^https:\/\/[a-z0-9-]+\.vercel\.app$/i.test(normalized) ||
          /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(normalized)
        ) {
          return callback(null, true);
        }
        return callback(null, false);
      },
      credentials: true
    })
  );
  app.use(express.json({ limit: '6mb' }));

  app.use('/api', (_req, res, next) => {
    res.set({
      'Cache-Control': 'no-store, no-cache, must-revalidate, proxy-revalidate',
      Pragma: 'no-cache',
      Expires: '0',
      'Surrogate-Control': 'no-store'
    });
    next();
  });

  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      stage: 4,
      service: 'life-os-backend',
      database: store.mode,
      aiConfigured: Boolean(String(process.env.GEMINI_API_KEY || '').trim()),
      scheduler: isVercel ? { ...scheduler.getStatus(), running: false, mode: 'on-demand-serverless' } : scheduler.getStatus(),
      timestamp: new Date().toISOString()
    });
  });

  app.use('/api/workspace', createWorkspaceRouter(store, requireAuth));
  app.use('/api/brief', createBriefRouter(store, requireAuth));
  app.use('/api/auth', createAuthRouter(store, jwtSecret, requireAuth));
  app.use('/api/schedules', createSchedulesRouter(store, requireAuth));
  app.use('/api/timers', createTimersRouter(store, requireAuth));
  app.use('/api/weather', createWeatherRouter(store, requireAuth));
  app.use('/api/calendar', createCalendarRouter(store, jwtSecret, requireAuth));
  app.use('/api/news', createNewsRouter(store, requireAuth, scheduler));
  app.use('/api/emails', createEmailsRouter(store, requireAuth));
  app.use('/api/finance', createFinanceRouter(store, requireAuth));
  app.use('/api/health-lifestyle', createHealthRouter(store, requireAuth));
  app.use('/api/notes', createNotesRouter(store, requireAuth));
  app.use('/api/ai', createAiRouter(store, requireAuth));
  app.use('/api/demo', createDemoRouter(store, requireAuth));
  app.use('/api/fishing', createFishingRouter(store, requireAuth));
  app.use('/api/notifications', createNotificationsRouter(store, requireAuth));

  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'API endpoint không tồn tại.' });
  });

  if (typeof mountFrontend === 'function') {
    await mountFrontend(app);
  }

  app.use((err, _req, res, _next) => {
    const statusCode = Number(err?.status || err?.statusCode) || 500;
    if (statusCode >= 500) {
      console.error('Unhandled error:', err);
    }
    res.status(statusCode).json({ error: err.message || 'Lỗi hệ thống nội bộ.' });
  });

  return { app, db: store, scheduler };
}
