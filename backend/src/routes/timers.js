import express from 'express';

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

  router.get('/', requireAuth, (req, res) => {
    const rows = db
      .prepare('SELECT * FROM timers WHERE user_id = ? ORDER BY created_at DESC LIMIT 30')
      .all(req.user.id);
    return res.json({ timers: rows.map(mapTimer) });
  });

  router.post('/', requireAuth, (req, res) => {
    const label = String(req.body?.label || 'Hẹn giờ nhanh').trim();
    const durationSeconds = Math.max(10, Number(req.body?.durationSeconds || 0));
    const targetTime = req.body?.targetTime
      ? new Date(req.body.targetTime).toISOString()
      : new Date(Date.now() + durationSeconds * 1000).toISOString();

    if (Number.isNaN(Date.parse(targetTime))) {
      return res.status(400).json({ error: 'Thời điểm hẹn giờ không hợp lệ.' });
    }

    const result = db
      .prepare(
        `INSERT INTO timers (user_id, label, duration_seconds, target_time, status)
         VALUES (?, ?, ?, ?, 'running')`
      )
      .run(req.user.id, label, durationSeconds, targetTime);

    const created = db.prepare('SELECT * FROM timers WHERE id = ?').get(result.lastInsertRowid);
    return res.status(201).json({ timer: mapTimer(created) });
  });

  router.patch('/:id', requireAuth, (req, res) => {
    const id = Number(req.params.id);
    const existing = db.prepare('SELECT * FROM timers WHERE id = ? AND user_id = ?').get(id, req.user.id);
    if (!existing) {
      return res.status(404).json({ error: 'Không tìm thấy bộ hẹn giờ.' });
    }

    const validStatuses = new Set(['running', 'paused', 'completed']);
    const status = validStatuses.has(req.body?.status) ? req.body.status : existing.status;

    db.prepare('UPDATE timers SET status = ? WHERE id = ? AND user_id = ?').run(status, id, req.user.id);
    const updated = db.prepare('SELECT * FROM timers WHERE id = ?').get(id);
    return res.json({ timer: mapTimer(updated) });
  });

  router.delete('/:id', requireAuth, (req, res) => {
    const id = Number(req.params.id);
    const result = db.prepare('DELETE FROM timers WHERE id = ? AND user_id = ?').run(id, req.user.id);
    if (result.changes === 0) {
      return res.status(404).json({ error: 'Không tìm thấy bộ hẹn giờ.' });
    }
    return res.json({ deleted: true, id });
  });

  return router;
}
