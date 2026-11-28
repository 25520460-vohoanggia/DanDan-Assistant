import express from 'express';
import { asyncHandler } from '../middleware/asyncHandler.js';
import { mapTimer } from '../store.js';

export function createTimersRouter(store, requireAuth) {
  const router = express.Router();

  router.get(
    '/',
    requireAuth,
    asyncHandler(async (req, res) => {
      const rows = await store.listTimers(req.user);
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

      const created = await store.createTimer(req.user, { label, durationSeconds, targetTime });
      return res.status(201).json({ timer: mapTimer(created) });
    })
  );

  router.patch(
    '/:id',
    requireAuth,
    asyncHandler(async (req, res) => {
      const id = Number(req.params.id);
      const existing = await store.getTimerById(req.user, id);
      if (!existing) {
        return res.status(404).json({ error: 'Không tìm thấy bộ hẹn giờ.' });
      }

      const validStatuses = new Set(['running', 'paused', 'completed']);
      const status = validStatuses.has(req.body?.status) ? req.body.status : existing.status;

      const updated = await store.updateTimerStatus(req.user, id, status);
      return res.json({ timer: mapTimer(updated) });
    })
  );

  router.delete(
    '/:id',
    requireAuth,
    asyncHandler(async (req, res) => {
      const id = Number(req.params.id);
      const deleted = await store.deleteTimer(req.user, id);
      if (!deleted) {
        return res.status(404).json({ error: 'Không tìm thấy bộ hẹn giờ.' });
      }
      return res.json({ deleted: true, id });
    })
  );

  return router;
}
