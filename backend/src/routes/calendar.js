import express from 'express';
import jwt from 'jsonwebtoken';
import { asyncHandler } from '../middleware/asyncHandler.js';
import { mapSchedule } from '../store.js';
import {
  buildGoogleConnectAuthUrl,
  disconnectGoogleAccount,
  getValidGoogleAccessToken,
  isGoogleAuthConfigured,
  persistGoogleOAuthTokens,
  resolveAppBaseUrl
} from '../services/googleAuthService.js';
import {
  exchangeCodeForTokens,
  exportSchedulesToIcs,
  fetchGoogleCalendarEvents,
  isGoogleOAuthConfigured,
  parseIcsEvents,
  pushScheduleToGoogleCalendar
} from '../services/googleCalendarService.js';

export function createCalendarRouter(store, jwtSecret, requireAuth) {
  const router = express.Router();

  router.get(
    '/status',
    requireAuth,
    asyncHandler(async (req, res) => {
      const [user, logs] = await Promise.all([
        store.getUserById(req.user),
        store.listSyncLogs(req.user)
      ]);
      let tokenState = { connected: false, hasCalendarScope: false, hasGmailScope: false };
      try {
        tokenState = await getValidGoogleAccessToken(store, req.user);
      } catch {
        // Ignore refresh error when polling passive status
      }

      const hasCal = Boolean(tokenState.hasCalendarScope || user?.google_calendar_connected);
      res.json({
        googleOAuthConfigured: isGoogleOAuthConfigured() || isGoogleAuthConfigured(),
        connected: Boolean((tokenState.connected && hasCal) || user?.google_calendar_connected),
        hasCalendarScope: hasCal,
        hasGmailScope: Boolean(tokenState.hasGmailScope),
        calendarId: user?.google_calendar_id || 'primary',
        logs
      });
    })
  );

  router.get('/google/auth-url', requireAuth, (req, res) => {
    if (!isGoogleAuthConfigured()) {
      return res.status(400).json({
        error:
          'Chưa cấu hình GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET. Bạn vẫn có thể nhập hoặc xuất tệp .ics ngay bên dưới.'
      });
    }
    const baseUrl = resolveAppBaseUrl(req);
    const state = jwt.sign(
      { userId: req.user.id, mode: 'connect', purpose: 'google_oauth', origin: baseUrl },
      jwtSecret,
      { expiresIn: '15m' }
    );
    return res.json({ authUrl: buildGoogleConnectAuthUrl(state, baseUrl) });
  });

  router.get(
    '/google/callback',
    asyncHandler(async (req, res) => {
      const { code, state } = req.query;
      const origin = resolveAppBaseUrl(req);
      const frontendUrl = String(process.env.FRONTEND_URL || origin).replace(/\/+$/, '');
      if (!code || !state) {
        return res.redirect(`${frontendUrl}/?gcal=error`);
      }

      try {
        const decoded = jwt.verify(String(state), jwtSecret);
        const tokens = await exchangeCodeForTokens(String(code), origin);
        const expiryMs = Date.now() + Number(tokens.expires_in || 3600) * 1000;
        const userCtx = { id: decoded.sub };

        await persistGoogleOAuthTokens(store, userCtx, {
          accessToken: tokens.access_token,
          refreshToken: tokens.refresh_token,
          expiryMs,
          scopes: tokens.scope || 'https://www.googleapis.com/auth/calendar.events'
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
      let tokenState;
      try {
        tokenState = await getValidGoogleAccessToken(store, req.user);
      } catch (err) {
        return res.status(401).json({ error: `Phiên Google đã hết hạn, vui lòng kết nối lại Google (${err.message}).` });
      }

      const user = await store.getUserById(req.user);
      if (!tokenState?.connected || !tokenState.accessToken || !tokenState.hasCalendarScope) {
        return res.status(400).json({ error: 'Chưa kết nối Google Calendar. Hãy đăng nhập hoặc kết nối Google trước.' });
      }

      try {
        const accessToken = tokenState.accessToken;
        const calendarId = user?.google_calendar_id || 'primary';
        const remoteEvents = await fetchGoogleCalendarEvents(accessToken, calendarId);
        let pulledCount = 0;

        for (const ev of remoteEvents) {
          const startRaw = ev.start?.dateTime || (ev.start?.date ? `${ev.start.date}T09:00:00Z` : null);
          if (!startRaw || !ev.summary || !ev.id) continue;
          const endRaw = ev.end?.dateTime || (ev.end?.date ? `${ev.end.date}T10:00:00Z` : null);
          await store.upsertExternalSchedule(req.user, {
            title: ev.summary,
            description: ev.description || '',
            startTime: new Date(startRaw).toISOString(),
            endTime: endRaw ? new Date(endRaw).toISOString() : null,
            category: 'work',
            externalId: ev.id,
            externalEventId: ev.id
          });
          pulledCount += 1;
        }

        const localOnly = await store.listLocalUnsyncedSchedules(req.user);
        let pushedCount = 0;

        for (const item of localOnly) {
          const created = await pushScheduleToGoogleCalendar(accessToken, item, calendarId);
          if (created?.id) {
            await store.markScheduleExternalId(req.user, item.id, created.id);
            pushedCount += 1;
          }
        }

        await store.addSyncLog(req.user, {
          provider: 'google_calendar',
          status: 'success',
          syncedCount: pulledCount + pushedCount,
          message: `Kéo về ${pulledCount} lịch, đẩy lên ${pushedCount} lịch.`
        });

        const scheduleRows = await store.listSchedules(req.user);
        const schedules = (scheduleRows || []).map(mapSchedule);

        return res.json({
          pulledCount,
          importedCount: pulledCount,
          pushedCount,
          schedules
        });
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
      await disconnectGoogleAccount(store, req.user);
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
