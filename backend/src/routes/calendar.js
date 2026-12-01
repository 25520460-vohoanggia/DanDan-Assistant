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

export function createCalendarRouter(store, jwtSecret, requireAuth) {
  const router = express.Router();

  router.get(
    '/status',
    requireAuth,
    asyncHandler(async (req, res) => {
      const user = await store.getUserById(req.user);
      const logs = await store.listSyncLogs(req.user);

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
          'Chưa cấu hình GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET. Bạn vẫn có thể nhập hoặc xuất tệp .ics ngay bên dưới.'
      });
    }
    const origin = process.env.APP_BASE_URL || `${req.protocol}://${req.get('host')}`;
    const state = jwt.sign({ sub: req.user.id, purpose: 'gcal' }, jwtSecret, { expiresIn: '15m' });
    return res.json({ authUrl: buildGoogleAuthUrl(state, origin) });
  });

  router.get(
    '/google/callback',
    asyncHandler(async (req, res) => {
      const { code, state } = req.query;
      const origin = process.env.APP_BASE_URL || `${req.protocol}://${req.get('host')}`;
      const frontendUrl = process.env.FRONTEND_URL || origin;
      if (!code || !state) {
        return res.redirect(`${frontendUrl}/?gcal=error`);
      }

      try {
        const decoded = jwt.verify(String(state), jwtSecret);
        const tokens = await exchangeCodeForTokens(String(code), origin);
        const expiryMs = Date.now() + Number(tokens.expires_in || 3600) * 1000;

        await store.saveGoogleTokens(decoded.sub, {
          accessToken: tokens.access_token,
          refreshToken: tokens.refresh_token,
          expiryMs
        });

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
      const user = await store.getUserById(req.user);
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
          await store.updateGoogleAccessToken(user.id, accessToken, expiryMs, req.user.sb);
        }

        const remoteEvents = await fetchGoogleCalendarEvents(accessToken, user.google_calendar_id || 'primary');
        let importedCount = 0;

        for (const ev of remoteEvents) {
          const startRaw = ev.start?.dateTime || (ev.start?.date ? `${ev.start.date}T09:00:00Z` : null);
          if (!startRaw || !ev.summary) continue;
          const endRaw = ev.end?.dateTime || (ev.end?.date ? `${ev.end.date}T10:00:00Z` : null);
          await store.upsertExternalSchedule(req.user, {
            title: ev.summary,
            description: ev.description || '',
            startTime: new Date(startRaw).toISOString(),
            endTime: endRaw ? new Date(endRaw).toISOString() : null,
            category: 'work',
            externalId: ev.id
          });
          importedCount += 1;
        }

        const localOnly = await store.listLocalUnsyncedSchedules(req.user);
        let pushedCount = 0;

        for (const item of localOnly) {
          const created = await pushScheduleToGoogleCalendar(accessToken, item, user.google_calendar_id || 'primary');
          if (created?.id) {
            await store.markScheduleExternalId(req.user, item.id, created.id);
            pushedCount += 1;
          }
        }

        await store.addSyncLog(req.user, {
          provider: 'google_calendar',
          status: 'success',
          syncedCount: importedCount + pushedCount,
          message: `Kéo về ${importedCount} lịch, đẩy lên ${pushedCount} lịch.`
        });

        return res.json({ importedCount, pushedCount });
      } catch (err) {
        await store.addSyncLog(req.user, {
          provider: 'google_calendar',
          status: 'error',
          syncedCount: 0,
          message: err.message
        });
        return res.status(502).json({ error: `Lỗi đồng bộ Google Calendar: ${err.message}` });
      }
    })
  );

  router.post(
    '/google/disconnect',
    requireAuth,
    asyncHandler(async (req, res) => {
      await store.disconnectGoogle(req.user);
      return res.json({ connected: false });
    })
  );

  router.get(
    '/ics/export',
    requireAuth,
    asyncHandler(async (req, res) => {
      const schedules = await store.listSchedules(req.user);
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
      let importedCount = 0;

      for (const ev of events) {
        const uid = ev.uid || `${ev.title}-${ev.startTime}`;
        await store.upsertExternalSchedule(req.user, {
          title: ev.title,
          description: ev.description || '',
          startTime: ev.startTime,
          endTime: ev.endTime || null,
          category: 'personal',
          externalId: uid
        });
        importedCount += 1;
      }

      await store.addSyncLog(req.user, {
        provider: 'ics_import',
        status: 'success',
        syncedCount: importedCount,
        message: `Đã nhập ${importedCount} sự kiện từ file .ics.`
      });

      return res.json({ importedCount });
    })
  );

  return router;
}
