import express from 'express';
import { asyncHandler } from '../middleware/asyncHandler.js';

function mapTimer(row) {
  return {
    id: row.id,
    userId: row.user_id,
    label: row.label,
    durationSeconds: row.duration_seconds,
    targetTime: row.target_time,
    status: row.status,
    createdAt: row.created_at
  };
}

export function createTimersRouter(db, requireAuth) {
  const router = express.Router();

  router.get(
    '/',
    requireAuth,
    asyncHandler(async (req, res) => {
      const rows = await db.all('SELECT * FROM timers WHERE user_id = ? ORDER BY created_at DESC LIMIT 30', [
        req.user.id
      ]);
      return res.json({ timers: rows.map(mapTimer) });
    })
  );

  router.post(
    '/',
    requireAuth,
    asyncHandler(async (req, res) => {
      const label = String(req.body?.label || 'Hẹn giờ nhanh').trim();
      const durationSeconds = Math.max(10, Number(req.body?.durationSeconds || 0));
      const targetTime = req.body?.targetTime
        ? new Date(req.body.targetTime).toISOString()
        : new Date(Date.now() + durationSeconds * 1000).toISOString();

      if (Number.isNaN(Date.parse(targetTime))) {
        return res.status(400).json({ error: 'Thời điểm hẹn giờ không hợp lệ.' });
      }

      const created = await db.get(
        `INSERT INTO timers (user_id, label, duration_seconds, target_time, status)
         VALUES (?, ?, ?, ?, 'running')
         RETURNING *`,
        [req.user.id, label, durationSeconds, targetTime]
      );

      return res.status(201).json({ timer: mapTimer(created) });
    })
  );

  router.patch(
    '/:id',
    requireAuth,
    asyncHandler(async (req, res) => {
      const id = Number(req.params.id);
      const existing = await db.get('SELECT * FROM timers WHERE id = ? AND user_id = ?', [id, req.user.id]);
      if (!existing) {
        return res.status(404).json({ error: 'Không tìm thấy bộ hẹn giờ.' });
      }

      const validStatuses = new Set(['running', 'paused', 'completed']);
      const status = validStatuses.has(req.body?.status) ? req.body.status : existing.status;

      const updated = await db.get(
        'UPDATE timers SET status = ? WHERE id = ? AND user_id = ? RETURNING *',
        [status, id, req.user.id]
      );
      return res.json({ timer: mapTimer(updated) });
    })
  );

  router.delete(
    '/:id',
    requireAuth,
    asyncHandler(async (req, res) => {
      const id = Number(req.params.id);
      const result = await db.run('DELETE FROM timers WHERE id = ? AND user_id = ?', [id, req.user.id]);
      if (result.changes === 0) {
        return res.status(404).json({ error: 'Không tìm thấy bộ hẹn giờ.' });
      }
      return res.json({ deleted: true, id });
    })
  );

  return router;
}
