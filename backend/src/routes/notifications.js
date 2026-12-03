import express from 'express';
import { asyncHandler } from '../middleware/asyncHandler.js';
import { getMorningBrief } from '../services/morningBriefService.js';
import { mapSchedule } from '../store.js';
import {
  buildMorningBriefEmail,
  buildScamAlertEmail,
  buildScheduleReminderEmail,
  isSmtpConfigured,
  sendMailViaSmtp
} from '../services/notificationMailService.js';

export function createNotificationsRouter(store, requireAuth, { transportFactory = null } = {}) {
  const router = express.Router();
  router.use(requireAuth);

  router.get('/status', (_req, res) => {
    return res.json({ smtpConfigured: isSmtpConfigured() });
  });

  router.post(
    '/send-brief',
    asyncHandler(async (req, res) => {
      const [user, brief, scheduleRows] = await Promise.all([
        store.getUserById(req.user),
        getMorningBrief({ store, userCtx: req.user }),
        store.listSchedules(req.user)
      ]);

      const to = user?.email || req.user?.email;
      const schedules = (scheduleRows || []).map(mapSchedule);
      const emailPayload = buildMorningBriefEmail({
        userName: user?.full_name || to,
        brief,
        schedules
      });

      const result = await sendMailViaSmtp(
        { to, ...emailPayload },
        { transportFactory }
      );
      return res.json(result);
    })
  );

  router.post(
    '/send-schedule-reminder',
    asyncHandler(async (req, res) => {
      const scheduleId = Number(req.body?.scheduleId);
      if (!Number.isFinite(scheduleId) || scheduleId <= 0) {
        return res.status(400).json({ error: 'scheduleId không hợp lệ.' });
      }

      const [user, row] = await Promise.all([
        store.getUserById(req.user),
        store.getScheduleById(req.user, scheduleId)
      ]);
      if (!row) {
        return res.status(404).json({ error: 'Không tìm thấy lịch hẹn cần gửi nhắc.' });
      }

      const to = user?.email || req.user?.email;
      const schedule = mapSchedule(row);
      const emailPayload = buildScheduleReminderEmail({
        userName: user?.full_name || to,
        schedule
      });

      const result = await sendMailViaSmtp(
        { to, ...emailPayload },
        { transportFactory }
      );
      return res.json(result);
    })
  );

  router.post(
    '/send-scam-alert',
    asyncHandler(async (req, res) => {
      const verdict = String(req.body?.verdict || '').trim();
      const summary = String(req.body?.summary || '').trim();
      const riskScore = Number(req.body?.riskScore);
      const suspiciousUrls = Array.isArray(req.body?.suspiciousUrls)
        ? req.body.suspiciousUrls.map((u) => String(u || '').trim()).filter(Boolean)
        : [];

      if (!verdict || !summary || !Number.isFinite(riskScore)) {
        return res.status(400).json({ error: 'Thiếu dữ liệu báo cáo lừa đảo (verdict, riskScore, summary).' });
      }

      const user = await store.getUserById(req.user);
      const to = user?.email || req.user?.email;
      const emailPayload = buildScamAlertEmail({
        userName: user?.full_name || to,
        verdict,
        riskScore,
        summary,
        suspiciousUrls
      });

      const result = await sendMailViaSmtp(
        { to, ...emailPayload },
        { transportFactory }
      );
      return res.json(result);
    })
  );

  return router;
}
