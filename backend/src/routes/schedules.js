import express from 'express';
import { getWeatherForLocation } from '../services/weatherService.js';
import { asyncHandler } from '../middleware/asyncHandler.js';
import { mapSchedule } from '../store.js';
import { getValidGoogleAccessToken } from '../services/googleAuthService.js';
import { deleteGoogleCalendarEvent, updateGoogleCalendarEvent } from '../services/googleCalendarService.js';

const VALID_CATEGORIES = new Set(['work', 'personal', 'health', 'reminder']);
const VALID_PRIORITIES = new Set(['important_urgent', 'not_important_urgent', 'other']);
const VN_OFFSET_MS = 7 * 60 * 60 * 1000;

function resolveScheduleEndTime(rawEnd, referenceStartIso) {
  if (rawEnd === null || rawEnd === undefined || String(rawEnd).trim() === '') return { iso: null, error: null };
  const s = String(rawEnd).trim();
  let endMs = NaN;
  const hhmm = s.match(/^([01]?\d|2[0-3]):([0-5]\d)$/);
  if (hhmm && referenceStartIso && !Number.isNaN(Date.parse(referenceStartIso))) {
    const refVn = new Date(Date.parse(referenceStartIso) + VN_OFFSET_MS);
    endMs =
      Date.UTC(refVn.getUTCFullYear(), refVn.getUTCMonth(), refVn.getUTCDate(), Number(hhmm[1]), Number(hhmm[2]), 0, 0) -
      VN_OFFSET_MS;
  } else {
    endMs = Date.parse(s);
  }
  if (Number.isNaN(endMs)) {
    return { iso: null, error: 'Thời gian kết thúc không hợp lệ (ISO string hoặc HH:MM).' };
  }
  const startMs = Date.parse(referenceStartIso);
  if (!Number.isNaN(startMs) && endMs <= startMs) {
    return { iso: null, error: 'Giờ kết thúc phải sau giờ bắt đầu.' };
  }
  return { iso: new Date(endMs).toISOString(), error: null };
}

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
      const description = String(req.body?.description ?? req.body?.notes ?? '').trim();
      const startTime = String(req.body?.startTime || '').trim();
      const rawEnd = req.body?.endTime !== undefined ? req.body.endTime : req.body?.end_time;
      const category = VALID_CATEGORIES.has(req.body?.category) ? req.body.category : 'personal';
      const priority = VALID_PRIORITIES.has(req.body?.priority) ? req.body.priority : 'other';
      const reminderMinutes = Math.max(0, Number(req.body?.reminderMinutes ?? 15));

      if (!title) {
        return res.status(400).json({ error: 'Vui lòng nhập tiêu đề lịch hẹn.' });
      }
      if (!startTime || Number.isNaN(Date.parse(startTime))) {
        return res.status(400).json({ error: 'Thời gian bắt đầu không hợp lệ (ISO string).' });
      }

      const startIso = new Date(startTime).toISOString();
      const endResolved = resolveScheduleEndTime(rawEnd, startIso);
      if (endResolved.error) {
        return res.status(400).json({ error: endResolved.error });
      }

      const created = await store.createSchedule(req.user, {
        title,
        description,
        startTime: startIso,
        endTime: endResolved.iso,
        category,
        priority,
        reminderMinutes
      });

      return res.status(201).json({ schedule: mapSchedule(created) });
    })
  );

  const handleUpdateSchedule = asyncHandler(async (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isFinite(id) || id <= 0) {
      return res.status(400).json({ error: 'Mã lịch hẹn không hợp lệ.' });
    }

    const rawDesc = req.body?.description !== undefined ? req.body.description : req.body?.notes;
    const rawEnd = req.body?.endTime !== undefined ? req.body.endTime : req.body?.end_time;
    const existing = typeof store.getScheduleById === 'function' ? await store.getScheduleById(req.user, id) : null;

    let nextStartIso = existing?.start_time || null;
    if (req.body?.startTime !== undefined) {
      if (Number.isNaN(Date.parse(req.body.startTime))) {
        return res.status(400).json({ error: 'Thời gian bắt đầu không hợp lệ (ISO string).' });
      }
      nextStartIso = new Date(req.body.startTime).toISOString();
    }

    let nextEndResolved = { iso: undefined, error: null };
    if (rawEnd !== undefined) {
      nextEndResolved = resolveScheduleEndTime(rawEnd, nextStartIso || new Date().toISOString());
      if (nextEndResolved.error) {
        return res.status(400).json({ error: nextEndResolved.error });
      }
    }

    let updatedRow = null;
    if (typeof store.patchSchedule === 'function') {
      const patch = {};
      if (req.body?.title !== undefined) {
        const nextTitle = String(req.body.title).trim();
        if (!nextTitle) return res.status(400).json({ error: 'Tiêu đề lịch hẹn không được trống.' });
        patch.title = nextTitle;
      }
      if (rawDesc !== undefined) patch.description = String(rawDesc).trim();
      if (req.body?.startTime !== undefined) patch.startTime = nextStartIso;
      if (rawEnd !== undefined) patch.endTime = nextEndResolved.iso;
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

      updatedRow = await store.patchSchedule(req.user, id, patch);
      if (!updatedRow) {
        return res.status(404).json({ error: 'Không tìm thấy lịch hẹn.' });
      }
    } else {
      if (!existing) {
        return res.status(404).json({ error: 'Không tìm thấy lịch hẹn.' });
      }

      updatedRow = await store.updateSchedule(req.user, id, {
        title: req.body?.title !== undefined ? String(req.body.title).trim() : existing.title,
        description: rawDesc !== undefined ? String(rawDesc).trim() : existing.description,
        startTime: nextStartIso,
        endTime: rawEnd !== undefined ? nextEndResolved.iso : existing.end_time,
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
    }

    const remoteEventId = updatedRow?.external_event_id || updatedRow?.external_id;
    if (remoteEventId) {
      try {
        const [tokenState, user] = await Promise.all([
          getValidGoogleAccessToken(store, req.user),
          store.getUserById(req.user)
        ]);
        if (tokenState?.connected && tokenState.hasCalendarScope && tokenState.accessToken) {
          await updateGoogleCalendarEvent(tokenState.accessToken, remoteEventId, updatedRow, user?.google_calendar_id || 'primary');
        }
      } catch {
        // Local update succeeds even if remote Google Calendar patch fails
      }
    }

    return res.json({ schedule: mapSchedule(updatedRow) });
  });

  router.patch('/:id', requireAuth, handleUpdateSchedule);
  router.put('/:id', requireAuth, handleUpdateSchedule);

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
