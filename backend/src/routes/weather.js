import express from 'express';
import { getWeatherForLocation, VIETNAM_CITIES } from '../services/weatherService.js';
import { asyncHandler } from '../middleware/asyncHandler.js';

export function createWeatherRouter(db, requireAuth) {
  const router = express.Router();

  router.get('/cities', (_req, res) => {
    res.json({ cities: VIETNAM_CITIES });
  });

  router.get(
    '/',
    requireAuth,
    asyncHandler(async (req, res) => {
      const user = await db.get('SELECT * FROM users WHERE id = ?', [req.user.id]);
      if (!user) {
        return res.status(404).json({ error: 'Không tìm thấy người dùng.' });
      }

      const overrideCity = req.query.city ? VIETNAM_CITIES.find((c) => c.name === req.query.city) : null;
      const weather = await getWeatherForLocation(
        overrideCity
          ? { city: overrideCity.name, latitude: overrideCity.latitude, longitude: overrideCity.longitude }
          : user
      );
      return res.json({ weather });
    })
  );

  return router;
}
