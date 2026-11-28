import express from 'express';
import { getWeatherForLocation } from '../services/weatherService.js';
import { asyncHandler } from '../middleware/asyncHandler.js';

const VALID_CATEGORIES = new Set(['work', 'personal', 'health', 'reminder']);

function mapSchedule(row) {
  return {
    id: row.id,
    userId: row.user_id,
    title: row.title,
    description: row.description,
    startTime: row.start_time,
    endTime: row.end_time,
    category: row.category,
    isCompleted: Boolean(row.is_completed),
    reminderMinutes: row.reminder_minutes,
    source: row.source,
    externalId: row.external_id,
    createdAt: row.created_at,
    updatedAt: row.updated_at
  };
}

export function createSchedulesRouter(db, requireAuth) {
  const router = express.Router();

  router.get(
    '/',
    requireAuth,
    asyncHandler(async (req, res) => {
      const { category, completed, from, to } = req.query;
      let sql = 'SELECT * FROM schedules WHERE user_id = ?';
      const params = [req.user.id];

      if (category && VALID_CATEGORIES.has(String(category))) {
        sql += ' AND category = ?';
        params.push(String(category));
      }
      if (completed === 'true' || completed === 'false') {
        sql += ' AND is_completed = ?';
        params.push(completed === 'true' ? 1 : 0);
      }
      if (from) {
        sql += ' AND start_time >= ?';
        params.push(String(from));
      }
      if (to) {
        sql += ' AND start_time <= ?';
        params.push(String(to));
      }

      sql += ' ORDER BY is_completed ASC, start_time ASC';
      const rows = await db.all(sql, params);
      return res.json({ schedules: rows.map(mapSchedule) });
    })
  );

  router.get(
    '/widget-summary',
    requireAuth,
    asyncHandler(async (req, res) => {
      const user = await db.get('SELECT * FROM users WHERE id = ?', [req.user.id]);
      const upcoming = (
        await db.all(
          `SELECT * FROM schedules
           WHERE user_id = ? AND is_completed = 0
           ORDER BY start_time ASC
           LIMIT 3`,
          [req.user.id]
        )
      ).map(mapSchedule);

      const activeTimer = await db.get(
        `SELECT * FROM timers
         WHERE user_id = ? AND status = 'running'
         ORDER BY target_time ASC
         LIMIT 1`,
        [req.user.id]
      );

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
      const reminderMinutes = Math.max(0, Number(req.body?.reminderMinutes ?? 15));

      if (!title) {
        return res.status(400).json({ error: 'Vui lòng nhập tiêu đề lịch hẹn.' });
      }
      if (!startTime || Number.isNaN(Date.parse(startTime))) {
        return res.status(400).json({ error: 'Thời gian bắt đầu không hợp lệ (ISO string).' });
      }

      const created = await db.get(
        `INSERT INTO schedules (user_id, title, description, start_time, end_time, category, reminder_minutes, source)
         VALUES (?, ?, ?, ?, ?, ?, ?, 'local')
         RETURNING *`,
        [
          req.user.id,
          title,
          description,
          new Date(startTime).toISOString(),
          endTime ? new Date(endTime).toISOString() : null,
          category,
          reminderMinutes
        ]
      );

      return res.status(201).json({ schedule: mapSchedule(created) });
    })
  );

  router.patch(
    '/:id',
    requireAuth,
    asyncHandler(async (req, res) => {
      const id = Number(req.params.id);
      const existing = await db.get('SELECT * FROM schedules WHERE id = ? AND user_id = ?', [id, req.user.id]);
      if (!existing) {
        return res.status(404).json({ error: 'Không tìm thấy lịch hẹn.' });
      }

      const title = req.body?.title !== undefined ? String(req.body.title).trim() : existing.title;
      const description = req.body?.description !== undefined ? String(req.body.description).trim() : existing.description;
      const startTime =
        req.body?.startTime !== undefined ? new Date(req.body.startTime).toISOString() : existing.start_time;
      const endTime =
        req.body?.endTime !== undefined
          ? req.body.endTime
            ? new Date(req.body.endTime).toISOString()
            : null
          : existing.end_time;
      const category =
        req.body?.category !== undefined && VALID_CATEGORIES.has(req.body.category)
          ? req.body.category
          : existing.category;
      const isCompleted =
        req.body?.isCompleted !== undefined ? (req.body.isCompleted ? 1 : 0) : existing.is_completed;
      const reminderMinutes =
        req.body?.reminderMinutes !== undefined
          ? Math.max(0, Number(req.body.reminderMinutes))
          : existing.reminder_minutes;

      const updated = await db.get(
        `UPDATE schedules
         SET title = ?, description = ?, start_time = ?, end_time = ?, category = ?,
             is_completed = ?, reminder_minutes = ?, updated_at = CURRENT_TIMESTAMP
         WHERE id = ? AND user_id = ?
         RETURNING *`,
        [title, description, startTime, endTime, category, isCompleted, reminderMinutes, id, req.user.id]
      );

      return res.json({ schedule: mapSchedule(updated) });
    })
  );

  router.delete(
    '/:id',
    requireAuth,
    asyncHandler(async (req, res) => {
      const id = Number(req.params.id);
      const result = await db.run('DELETE FROM schedules WHERE id = ? AND user_id = ?', [id, req.user.id]);
      if (result.changes === 0) {
        return res.status(404).json({ error: 'Không tìm thấy lịch hẹn.' });
      }
      return res.json({ deleted: true, id });
    })
  );

  return router;
}
