import express from 'express';
import cors from 'cors';
import { initDatabase } from './db.js';
import { createAuthMiddleware } from './middleware/auth.js';
import { createAuthRouter } from './routes/auth.js';
import { createSchedulesRouter } from './routes/schedules.js';
import { createTimersRouter } from './routes/timers.js';
import { createWeatherRouter } from './routes/weather.js';
import { createCalendarRouter } from './routes/calendar.js';

export async function createApp({
  databaseUrl = process.env.DATABASE_URL || '',
  dbPath = process.env.DB_PATH || './data/life_os.db',
  jwtSecret = process.env.JWT_SECRET || 'dev-secret-change-me'
} = {}) {
  const db = await initDatabase({ databaseUrl, dbPath });
  const requireAuth = createAuthMiddleware(jwtSecret);

  const app = express();
  app.use(cors());
  app.use(express.json({ limit: '2mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      stage: 1,
      service: 'life-os-backend',
      database: db.dialect,
      timestamp: new Date().toISOString()
    });
  });

  app.use('/api/auth', createAuthRouter(db, jwtSecret, requireAuth));
  app.use('/api/schedules', createSchedulesRouter(db, requireAuth));
  app.use('/api/timers', createTimersRouter(db, requireAuth));
  app.use('/api/weather', createWeatherRouter(db, requireAuth));
  app.use('/api/calendar', createCalendarRouter(db, jwtSecret, requireAuth));

  app.use((err, _req, res, _next) => {
    console.error('Unhandled error:', err);
    res.status(500).json({ error: 'Lỗi hệ thống nội bộ.' });
  });

  return { app, db };
}
