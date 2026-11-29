import express from 'express';
import { asyncHandler } from '../middleware/asyncHandler.js';
import { generateLifestyleAdvice } from '../services/lifestyleAdvisorService.js';
import { getWeatherForLocation } from '../services/weatherService.js';

export function createHealthRouter(store, requireAuth) {
  const router = express.Router();
  router.use(requireAuth);

  /**
   * Helper: lấy thông tin thời tiết an toàn (nếu lỗi thì dùng fallback)
   */
  async function getSafeWeather(user) {
    try {
      return await getWeatherForLocation({
        city: user.city || 'Ho Chi Minh City',
        latitude: user.latitude,
        longitude: user.longitude
      });
    } catch {
      return {
        current: {
          tempC: 30,
          description: 'Nắng nhẹ',
          humidity: 70
        }
      };
    }
  }

  /**
   * GET /api/health/daily
   * Lấy nhật ký sức khỏe hôm nay + gợi ý lối sống AI (kết hợp giấc ngủ + thời tiết + lịch hẹn)
   */
  router.get(
    '/daily',
    asyncHandler(async (req, res) => {
      const todayStr = new Date().toISOString().slice(0, 10);
      let log = await store.getHealthLogByDate(req.user, todayStr);

      if (!log) {
        // Mặc định tạm thời nếu chưa nhập
        log = {
          logDate: todayStr,
          sleepHours: 7.0,
          sleepQuality: 'good',
          steps: 0,
          energyScore: 80,
          waterMl: 2000,
          notes: ''
        };
      }

      const weather = await getSafeWeather(req.user);
      const schedules = await store.listSchedules(req.user, { completed: false });
      const lifestyleAdvice = generateLifestyleAdvice({
        sleepHours: log.sleepHours,
        sleepQuality: log.sleepQuality,
        steps: log.steps,
        weather,
        schedulesToday: schedules
      });

      res.json({
        log,
        lifestyleAdvice
      });
    })
  );

  /**
   * POST /api/health/log
   * Cập nhật chỉ số sức khỏe (giờ ngủ, chất lượng ngủ, bước chân, lượng nước, ghi chú)
   */
  router.post(
    '/log',
    asyncHandler(async (req, res) => {
      const { logDate, sleepHours, sleepQuality, steps, energyScore, waterMl, notes } = req.body || {};
      const todayStr = new Date().toISOString().slice(0, 10);
      const targetDate = logDate ? String(logDate).slice(0, 10) : todayStr;

      const savedLog = await store.upsertHealthLog(req.user, {
        logDate: targetDate,
        sleepHours: Number(sleepHours) || 7.0,
        sleepQuality: sleepQuality || 'good',
        steps: Number(steps) || 0,
        energyScore: Number(energyScore) || 80,
        waterMl: Number(waterMl) || 2000,
        notes: notes || ''
      });

      const weather = await getSafeWeather(req.user);
      const schedules = await store.listSchedules(req.user, { completed: false });
      const lifestyleAdvice = generateLifestyleAdvice({
        sleepHours: savedLog.sleepHours,
        sleepQuality: savedLog.sleepQuality,
        steps: savedLog.steps,
        weather,
        schedulesToday: schedules
      });

      res.status(200).json({
        log: savedLog,
        lifestyleAdvice
      });
    })
  );

  /**
   * GET /api/health/recent
   * Lịch sử 7 ngày gần nhất để vẽ biểu đồ giấc ngủ & năng lượng
   */
  router.get(
    '/recent',
    asyncHandler(async (req, res) => {
      const days = Math.max(1, Math.min(30, parseInt(req.query.days, 10) || 7));
      const logs = await store.getRecentHealthLogs(req.user, days);
      res.json({ logs, days });
    })
  );

  /**
   * GET /api/health/lifestyle-advice
   * Khuyến nghị AI nhanh
   */
  router.get(
    '/lifestyle-advice',
    asyncHandler(async (req, res) => {
      const todayStr = new Date().toISOString().slice(0, 10);
      const log = (await store.getHealthLogByDate(req.user, todayStr)) || {
        sleepHours: 7.0,
        sleepQuality: 'good',
        steps: 0
      };
      const weather = await getSafeWeather(req.user);
      const schedules = await store.listSchedules(req.user, { completed: false });
      const lifestyleAdvice = generateLifestyleAdvice({
        sleepHours: log.sleepHours,
        sleepQuality: log.sleepQuality,
        steps: log.steps,
        weather,
        schedulesToday: schedules
      });
      res.json({ lifestyleAdvice });
    })
  );

  return router;
}
