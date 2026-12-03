import express from 'express';
import { getWeatherForLocation } from '../services/weatherService.js';
import { asyncHandler } from '../middleware/asyncHandler.js';
import { mapSchedule } from '../store.js';
import { getValidGoogleAccessToken } from '../services/googleAuthService.js';
import { deleteGoogleCalendarEvent } from '../services/googleCalendarService.js';

const VALID_CATEGORIES = new Set(['work', 'personal', 'health', 'reminder']);
const VALID_PRIORITIES = new Set(['important_urgent', 'not_important_urgent', 'other']);

export function createSchedulesRouter(store, requireAuth) {
  const router = express.Router();

  router.get(
    '/',
    requireAuth,
    asyncHandler(async (req, res) => {
      const { category, completed, from, to } = req.query;
      const rows = await store.listSchedules(req.user, {
        category: category && VALID_CATEGORIES.has(String(category)) ? String(category) : undefined,
        completed: completed === 'true' || completed === 'false' ? completed : undefined,
        from: from ? String(from) : undefined,
        to: to ? String(to) : undefined
      });
      return res.json({ schedules: rows.map(mapSchedule) });
    })
  );

  router.get(
    '/widget-summary',
    requireAuth,
    asyncHandler(async (req, res) => {
      const user = await store.getUserById(req.user);
      const upcoming = (await store.listUpcomingSchedules(req.user, 3)).map(mapSchedule);
      const activeTimer = await store.getActiveTimer(req.user);
      const weather = await getWeatherForLocation(user);

      return res.json({
        generatedAt: new Date().toISOString(),
        upcomingCount: upcoming.length,
        upcoming,
        activeTimer: activeTimer
          ? {
              id: activeTimer.id,
              label: activeTimer.label,
              targetTime: activeTimer.target_time,
              durationSeconds: activeTimer.duration_seconds
            }
          : null,
        weather: {
          city: weather.city,
          tempC: weather.current.tempC,
          description: weather.current.description,
          adviceHeadline: weather.advice.headline
        }
      });
    })
  );

  router.post(
    '/',
    requireAuth,
    asyncHandler(async (req, res) => {
      const title = String(req.body?.title || '').trim();
      const description = String(req.body?.description || '').trim();
      const startTime = String(req.body?.startTime || '').trim();
      const endTime = req.body?.endTime ? String(req.body.endTime).trim() : null;
      const category = VALID_CATEGORIES.has(req.body?.category) ? req.body.category : 'personal';
      const priority = VALID_PRIORITIES.has(req.body?.priority) ? req.body.priority : 'other';
      const reminderMinutes = Math.max(0, Number(req.body?.reminderMinutes ?? 15));

      if (!title) {
        return res.status(400).json({ error: 'Vui lòng nhập tiêu đề lịch hẹn.' });
      }
      if (!startTime || Number.isNaN(Date.parse(startTime))) {
        return res.status(400).json({ error: 'Thời gian bắt đầu không hợp lệ (ISO string).' });
      }

      const created = await store.createSchedule(req.user, {
        title,
        description,
        startTime: new Date(startTime).toISOString(),
        endTime: endTime ? new Date(endTime).toISOString() : null,
        category,
        priority,
        reminderMinutes
      });

      return res.status(201).json({ schedule: mapSchedule(created) });
    })
  );

  router.patch(
    '/:id',
    requireAuth,
    asyncHandler(async (req, res) => {
      const id = Number(req.params.id);
      if (!Number.isFinite(id) || id <= 0) {
        return res.status(400).json({ error: 'Mã lịch hẹn không hợp lệ.' });
      }

      if (typeof store.patchSchedule === 'function') {
        const patch = {};
        if (req.body?.title !== undefined) {
          const nextTitle = String(req.body.title).trim();
          if (!nextTitle) return res.status(400).json({ error: 'Tiêu đề lịch hẹn không được trống.' });
          patch.title = nextTitle;
        }
        if (req.body?.description !== undefined) patch.description = String(req.body.description).trim();
        if (req.body?.startTime !== undefined) {
          if (Number.isNaN(Date.parse(req.body.startTime))) {
            return res.status(400).json({ error: 'Thời gian bắt đầu không hợp lệ (ISO string).' });
          }
          patch.startTime = new Date(req.body.startTime).toISOString();
        }
        if (req.body?.endTime !== undefined) {
          if (req.body.endTime && Number.isNaN(Date.parse(req.body.endTime))) {
            return res.status(400).json({ error: 'Thời gian kết thúc không hợp lệ (ISO string).' });
          }
          patch.endTime = req.body.endTime ? new Date(req.body.endTime).toISOString() : null;
        }
        if (req.body?.category !== undefined && VALID_CATEGORIES.has(req.body.category)) {
          patch.category = req.body.category;
        }
        if (req.body?.priority !== undefined && VALID_PRIORITIES.has(req.body.priority)) {
          patch.priority = req.body.priority;
        }
        if (req.body?.isCompleted !== undefined) patch.isCompleted = req.body.isCompleted ? 1 : 0;
        if (req.body?.reminderMinutes !== undefined) {
          patch.reminderMinutes = Math.max(0, Number(req.body.reminderMinutes));
        }

        const updated = await store.patchSchedule(req.user, id, patch);
        if (!updated) {
          return res.status(404).json({ error: 'Không tìm thấy lịch hẹn.' });
        }
        return res.json({ schedule: mapSchedule(updated) });
      }

      const existing = await store.getScheduleById(req.user, id);
      if (!existing) {
        return res.status(404).json({ error: 'Không tìm thấy lịch hẹn.' });
      }

      const updated = await store.updateSchedule(req.user, id, {
        title: req.body?.title !== undefined ? String(req.body.title).trim() : existing.title,
        description: req.body?.description !== undefined ? String(req.body.description).trim() : existing.description,
        startTime:
          req.body?.startTime !== undefined ? new Date(req.body.startTime).toISOString() : existing.start_time,
        endTime:
          req.body?.endTime !== undefined
            ? req.body.endTime
              ? new Date(req.body.endTime).toISOString()
              : null
            : existing.end_time,
        category:
          req.body?.category !== undefined && VALID_CATEGORIES.has(req.body.category)
            ? req.body.category
            : existing.category,
        priority:
          req.body?.priority !== undefined && VALID_PRIORITIES.has(req.body.priority)
            ? req.body.priority
            : existing.priority || 'other',
        isCompleted: req.body?.isCompleted !== undefined ? (req.body.isCompleted ? 1 : 0) : existing.is_completed,
        reminderMinutes:
          req.body?.reminderMinutes !== undefined
            ? Math.max(0, Number(req.body.reminderMinutes))
            : existing.reminder_minutes
      });

      return res.json({ schedule: mapSchedule(updated) });
    })
  );

  router.delete(
    '/:id',
    requireAuth,
    asyncHandler(async (req, res) => {
      const id = Number(req.params.id);
      const existing = typeof store.getScheduleById === 'function' ? await store.getScheduleById(req.user, id) : null;
      const deleted = await store.deleteSchedule(req.user, id);
      if (!deleted) {
        return res.status(404).json({ error: 'Không tìm thấy lịch hẹn.' });
      }
      const remoteEventId = existing?.external_event_id || existing?.external_id;
      if (remoteEventId && existing?.source === 'google_calendar') {
        try {
          const [tokenState, user] = await Promise.all([
            getValidGoogleAccessToken(store, req.user),
            store.getUserById(req.user)
          ]);
          if (tokenState?.connected && tokenState.hasCalendarScope && tokenState.accessToken) {
            await deleteGoogleCalendarEvent(tokenState.accessToken, remoteEventId, user?.google_calendar_id || 'primary');
          }
        } catch {
          // Local deletion succeeds even if remote Google delete fails or offline
        }
      }
      return res.json({ deleted: true, id });
    })
  );

  return router;
}
