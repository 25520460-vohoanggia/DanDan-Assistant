import express from 'express';
import jwt from 'jsonwebtoken';
import { asyncHandler } from '../middleware/asyncHandler.js';
import {
  buildGoogleAuthUrl,
  exchangeCodeForTokens,
  exportSchedulesToIcs,
  fetchGoogleCalendarEvents,
  isGoogleOAuthConfigured,
  parseIcsEvents,
  pushScheduleToGoogleCalendar,
  refreshGoogleAccessToken
} from '../services/googleCalendarService.js';

export function createCalendarRouter(db, jwtSecret, requireAuth) {
  const router = express.Router();

  router.get(
    '/status',
    requireAuth,
    asyncHandler(async (req, res) => {
      const user = await db.get('SELECT * FROM users WHERE id = ?', [req.user.id]);
      const logs = await db.all('SELECT * FROM sync_logs WHERE user_id = ? ORDER BY created_at DESC LIMIT 10', [
        req.user.id
      ]);

      res.json({
        googleOAuthConfigured: isGoogleOAuthConfigured(),
        connected: Boolean(user?.google_calendar_connected),
        calendarId: user?.google_calendar_id || 'primary',
        logs
      });
    })
  );

  router.get('/google/auth-url', requireAuth, (req, res) => {
    if (!isGoogleOAuthConfigured()) {
      return res.status(400).json({
        error:
          'Chưa cấu hình GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET trong backend/.env. Bạn có thể dùng đồng bộ file .ics ngay bên dưới.'
      });
    }
    const state = jwt.sign({ sub: req.user.id, purpose: 'gcal' }, jwtSecret, { expiresIn: '15m' });
    return res.json({ authUrl: buildGoogleAuthUrl(state) });
  });

  router.get(
    '/google/callback',
    asyncHandler(async (req, res) => {
      const { code, state } = req.query;
      const frontendUrl = process.env.FRONTEND_URL || 'http://localhost:5173';
      if (!code || !state) {
        return res.redirect(`${frontendUrl}/?gcal=error`);
      }

      try {
        const decoded = jwt.verify(String(state), jwtSecret);
        const tokens = await exchangeCodeForTokens(String(code));
        const expiryMs = Date.now() + Number(tokens.expires_in || 3600) * 1000;

        await db.run(
          `UPDATE users
           SET google_calendar_connected = 1,
               google_access_token = ?,
               google_refresh_token = COALESCE(?, google_refresh_token),
               google_token_expiry = ?,
               updated_at = CURRENT_TIMESTAMP
           WHERE id = ?`,
          [tokens.access_token, tokens.refresh_token || null, expiryMs, decoded.sub]
        );

        return res.redirect(`${frontendUrl}/?gcal=connected`);
      } catch {
        return res.redirect(`${frontendUrl}/?gcal=error`);
      }
    })
  );

  router.post(
    '/google/sync',
    requireAuth,
    asyncHandler(async (req, res) => {
      const user = await db.get('SELECT * FROM users WHERE id = ?', [req.user.id]);
      if (!user?.google_calendar_connected || !user.google_access_token) {
        return res.status(400).json({ error: 'Chưa kết nối Google Calendar.' });
      }

      try {
        let accessToken = user.google_access_token;
        if (
          user.google_token_expiry &&
          Date.now() > Number(user.google_token_expiry) - 60_000 &&
          user.google_refresh_token
        ) {
          const refreshed = await refreshGoogleAccessToken(user.google_refresh_token);
          accessToken = refreshed.access_token;
          const expiryMs = Date.now() + Number(refreshed.expires_in || 3600) * 1000;
          await db.run('UPDATE users SET google_access_token = ?, google_token_expiry = ? WHERE id = ?', [
            accessToken,
            expiryMs,
            user.id
          ]);
        }

        const remoteEvents = await fetchGoogleCalendarEvents(accessToken, user.google_calendar_id || 'primary');
        let importedCount = 0;

        const upsertSql = `
          INSERT INTO schedules (user_id, title, description, start_time, end_time, category, source, external_id)
          VALUES (?, ?, ?, ?, ?, 'work', 'google_calendar', ?)
          ON CONFLICT(user_id, source, external_id) WHERE external_id IS NOT NULL
          DO UPDATE SET title = excluded.title, description = excluded.description, start_time = excluded.start_time, end_time = excluded.end_time, updated_at = CURRENT_TIMESTAMP
        `;

        for (const ev of remoteEvents) {
          const startRaw = ev.start?.dateTime || (ev.start?.date ? `${ev.start.date}T09:00:00Z` : null);
          if (!startRaw || !ev.summary) continue;
          const endRaw = ev.end?.dateTime || (ev.end?.date ? `${ev.end.date}T10:00:00Z` : null);
          await db.run(upsertSql, [
            user.id,
            ev.summary,
            ev.description || '',
            new Date(startRaw).toISOString(),
            endRaw ? new Date(endRaw).toISOString() : null,
            ev.id
          ]);
          importedCount += 1;
        }

        const localOnly = await db.all(
          "SELECT * FROM schedules WHERE user_id = ? AND source = 'local' AND external_id IS NULL",
          [user.id]
        );
        let pushedCount = 0;

        for (const item of localOnly) {
          const created = await pushScheduleToGoogleCalendar(accessToken, item, user.google_calendar_id || 'primary');
          if (created?.id) {
            await db.run('UPDATE schedules SET external_id = ? WHERE id = ?', [created.id, item.id]);
            pushedCount += 1;
          }
        }

        await db.run(
          `INSERT INTO sync_logs (user_id, provider, status, synced_count, message)
           VALUES (?, 'google_calendar', 'success', ?, ?)`,
          [user.id, importedCount + pushedCount, `Kéo về ${importedCount} lịch, đẩy lên ${pushedCount} lịch.`]
        );

        return res.json({ importedCount, pushedCount });
      } catch (err) {
        await db.run(
          `INSERT INTO sync_logs (user_id, provider, status, synced_count, message)
           VALUES (?, 'google_calendar', 'error', 0, ?)`,
          [user.id, err.message]
        );
        return res.status(502).json({ error: `Lỗi đồng bộ Google Calendar: ${err.message}` });
      }
    })
  );

  router.post(
    '/google/disconnect',
    requireAuth,
    asyncHandler(async (req, res) => {
      await db.run(
        `UPDATE users
         SET google_calendar_connected = 0, google_access_token = NULL, google_refresh_token = NULL, google_token_expiry = NULL
         WHERE id = ?`,
        [req.user.id]
      );
      return res.json({ connected: false });
    })
  );

  router.get(
    '/ics/export',
    requireAuth,
    asyncHandler(async (req, res) => {
      const schedules = await db.all('SELECT * FROM schedules WHERE user_id = ? ORDER BY start_time ASC', [
        req.user.id
      ]);
      const ics = exportSchedulesToIcs(schedules);
      res.setHeader('Content-Type', 'text/calendar; charset=utf-8');
      res.setHeader('Content-Disposition', 'attachment; filename="life-os-schedule.ics"');
      return res.send(ics);
    })
  );

  router.post(
    '/ics/import',
    requireAuth,
    asyncHandler(async (req, res) => {
      const icsContent = String(req.body?.icsContent || '');
      if (!icsContent.includes('BEGIN:VEVENT')) {
        return res.status(400).json({ error: 'Nội dung file .ics không hợp lệ hoặc không có sự kiện.' });
      }

      const events = parseIcsEvents(icsContent);
      const upsertSql = `
        INSERT INTO schedules (user_id, title, description, start_time, end_time, category, source, external_id)
        VALUES (?, ?, ?, ?, ?, 'personal', 'google_calendar', ?)
        ON CONFLICT(user_id, source, external_id) WHERE external_id IS NOT NULL
        DO UPDATE SET title = excluded.title, description = excluded.description, start_time = excluded.start_time, end_time = excluded.end_time, updated_at = CURRENT_TIMESTAMP
      `;

      let importedCount = 0;
      for (const ev of events) {
        const uid = ev.uid || `${ev.title}-${ev.startTime}`;
        await db.run(upsertSql, [
          req.user.id,
          ev.title,
          ev.description || '',
          ev.startTime,
          ev.endTime || null,
          uid
        ]);
        importedCount += 1;
      }

      await db.run(
        `INSERT INTO sync_logs (user_id, provider, status, synced_count, message)
         VALUES (?, 'ics_import', 'success', ?, ?)`,
        [req.user.id, importedCount, `Đã nhập ${importedCount} sự kiện từ file .ics.`]
      );

      return res.json({ importedCount });
    })
  );

  return router;
}
