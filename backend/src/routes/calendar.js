import express from 'express';
import jwt from 'jsonwebtoken';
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

  router.get('/status', requireAuth, (req, res) => {
    const user = db.prepare('SELECT * FROM users WHERE id = ?').get(req.user.id);
    const logs = db
      .prepare('SELECT * FROM sync_logs WHERE user_id = ? ORDER BY created_at DESC LIMIT 10')
      .all(req.user.id);

    res.json({
      googleOAuthConfigured: isGoogleOAuthConfigured(),
      connected: Boolean(user?.google_calendar_connected),
      calendarId: user?.google_calendar_id || 'primary',
      logs
    });
  });

  router.get('/google/auth-url', requireAuth, (req, res) => {
    if (!isGoogleOAuthConfigured()) {
      return res.status(400).json({
        error: 'Chưa cấu hình GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET trong backend/.env. Bạn có thể dùng đồng bộ file .ics ngay bên dưới.'
      });
    }
    const state = jwt.sign({ sub: req.user.id, purpose: 'gcal' }, jwtSecret, { expiresIn: '15m' });
    return res.json({ authUrl: buildGoogleAuthUrl(state) });
  });

  router.get('/google/callback', async (req, res) => {
    const { code, state } = req.query;
    const frontendUrl = process.env.FRONTEND_URL || 'http://localhost:5173';
    if (!code || !state) {
      return res.redirect(`${frontendUrl}/?gcal=error`);
    }

    try {
      const decoded = jwt.verify(String(state), jwtSecret);
      const tokens = await exchangeCodeForTokens(String(code));
      const expiryMs = Date.now() + Number(tokens.expires_in || 3600) * 1000;

      db.prepare(
        `UPDATE users
         SET google_calendar_connected = 1,
             google_access_token = ?,
             google_refresh_token = COALESCE(?, google_refresh_token),
             google_token_expiry = ?,
             updated_at = datetime('now')
         WHERE id = ?`
      ).run(tokens.access_token, tokens.refresh_token || null, expiryMs, decoded.sub);

      return res.redirect(`${frontendUrl}/?gcal=connected`);
    } catch {
      return res.redirect(`${frontendUrl}/?gcal=error`);
    }
  });

  router.post('/google/sync', requireAuth, async (req, res) => {
    const user = db.prepare('SELECT * FROM users WHERE id = ?').get(req.user.id);
    if (!user?.google_calendar_connected || !user.google_access_token) {
      return res.status(400).json({ error: 'Chưa kết nối Google Calendar.' });
    }

    try {
      let accessToken = user.google_access_token;
      if (user.google_token_expiry && Date.now() > user.google_token_expiry - 60_000 && user.google_refresh_token) {
        const refreshed = await refreshGoogleAccessToken(user.google_refresh_token);
        accessToken = refreshed.access_token;
        const expiryMs = Date.now() + Number(refreshed.expires_in || 3600) * 1000;
        db.prepare('UPDATE users SET google_access_token = ?, google_token_expiry = ? WHERE id = ?').run(
          accessToken,
          expiryMs,
          user.id
        );
      }

      // 1) Pull events from Google Calendar into local DB
      const remoteEvents = await fetchGoogleCalendarEvents(accessToken, user.google_calendar_id || 'primary');
      let importedCount = 0;

      const upsertStmt = db.prepare(`
        INSERT INTO schedules (user_id, title, description, start_time, end_time, category, source, external_id)
        VALUES (?, ?, ?, ?, ?, 'work', 'google_calendar', ?)
        ON CONFLICT(user_id, source, external_id) WHERE external_id IS NOT NULL
        DO UPDATE SET title = excluded.title, description = excluded.description, start_time = excluded.start_time, end_time = excluded.end_time, updated_at = datetime('now')
      `);

      for (const ev of remoteEvents) {
        const startRaw = ev.start?.dateTime || (ev.start?.date ? `${ev.start.date}T09:00:00Z` : null);
        if (!startRaw || !ev.summary) continue;
        const endRaw = ev.end?.dateTime || (ev.end?.date ? `${ev.end.date}T10:00:00Z` : null);
        upsertStmt.run(
          user.id,
          ev.summary,
          ev.description || '',
          new Date(startRaw).toISOString(),
          endRaw ? new Date(endRaw).toISOString() : null,
          ev.id
        );
        importedCount += 1;
      }

      // 2) Push unsynced local schedules to Google Calendar
      const localOnly = db
        .prepare("SELECT * FROM schedules WHERE user_id = ? AND source = 'local' AND external_id IS NULL")
        .all(user.id);
      let pushedCount = 0;

      for (const item of localOnly) {
        const created = await pushScheduleToGoogleCalendar(accessToken, item, user.google_calendar_id || 'primary');
        if (created?.id) {
          db.prepare('UPDATE schedules SET external_id = ? WHERE id = ?').run(created.id, item.id);
          pushedCount += 1;
        }
      }

      db.prepare(
        `INSERT INTO sync_logs (user_id, provider, status, synced_count, message)
         VALUES (?, 'google_calendar', 'success', ?, ?)`
      ).run(user.id, importedCount + pushedCount, `Kéo về ${importedCount} lịch, đẩy lên ${pushedCount} lịch.`);

      return res.json({ importedCount, pushedCount });
    } catch (err) {
      db.prepare(
        `INSERT INTO sync_logs (user_id, provider, status, synced_count, message)
         VALUES (?, 'google_calendar', 'error', 0, ?)`
      ).run(user.id, err.message);
      return res.status(502).json({ error: `Lỗi đồng bộ Google Calendar: ${err.message}` });
    }
  });

  router.post('/google/disconnect', requireAuth, (req, res) => {
    db.prepare(
      `UPDATE users
       SET google_calendar_connected = 0, google_access_token = NULL, google_refresh_token = NULL, google_token_expiry = NULL
       WHERE id = ?`
    ).run(req.user.id);
    return res.json({ connected: false });
  });

  /**
   * Export schedules as standard iCalendar (.ics) file so user can import to Google/Apple Calendar.
   */
  router.get('/ics/export', requireAuth, (req, res) => {
    const schedules = db
      .prepare('SELECT * FROM schedules WHERE user_id = ? ORDER BY start_time ASC')
      .all(req.user.id);
    const ics = exportSchedulesToIcs(schedules);
    res.setHeader('Content-Type', 'text/calendar; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="life-os-schedule.ics"');
    return res.send(ics);
  });

  /**
   * Import events from a Google Calendar .ics export text payload.
   */
  router.post('/ics/import', requireAuth, (req, res) => {
    const icsContent = String(req.body?.icsContent || '');
    if (!icsContent.includes('BEGIN:VEVENT')) {
      return res.status(400).json({ error: 'Nội dung file .ics không hợp lệ hoặc không có sự kiện.' });
    }

    const events = parseIcsEvents(icsContent);
    const upsertStmt = db.prepare(`
      INSERT INTO schedules (user_id, title, description, start_time, end_time, category, source, external_id)
      VALUES (?, ?, ?, ?, ?, 'personal', 'google_calendar', ?)
      ON CONFLICT(user_id, source, external_id) WHERE external_id IS NOT NULL
      DO UPDATE SET title = excluded.title, description = excluded.description, start_time = excluded.start_time, end_time = excluded.end_time, updated_at = datetime('now')
    `);

    let importedCount = 0;
    for (const ev of events) {
      const uid = ev.uid || `${ev.title}-${ev.startTime}`;
      upsertStmt.run(req.user.id, ev.title, ev.description || '', ev.startTime, ev.endTime || null, uid);
      importedCount += 1;
    }

    db.prepare(
      `INSERT INTO sync_logs (user_id, provider, status, synced_count, message)
       VALUES (?, 'ics_import', 'success', ?, ?)`
    ).run(req.user.id, importedCount, `Đã nhập ${importedCount} sự kiện từ file .ics.`);

    return res.json({ importedCount });
  });

  return router;
}
