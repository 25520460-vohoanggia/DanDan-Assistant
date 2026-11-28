import express from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { VIETNAM_CITIES } from '../services/weatherService.js';
import { asyncHandler } from '../middleware/asyncHandler.js';

function sanitizeUser(row) {
  if (!row) return null;
  return {
    id: row.id,
    email: row.email,
    fullName: row.full_name,
    city: row.city,
    latitude: row.latitude,
    longitude: row.longitude,
    googleCalendarConnected: Boolean(row.google_calendar_connected),
    googleCalendarId: row.google_calendar_id || 'primary',
    createdAt: row.created_at
  };
}

export function createAuthRouter(db, jwtSecret, requireAuth) {
  const router = express.Router();

  router.post(
    '/register',
    asyncHandler(async (req, res) => {
      const email = String(req.body?.email || '').trim().toLowerCase();
      const password = String(req.body?.password || '');
      const fullName = String(req.body?.fullName || '').trim();
      const cityName = String(req.body?.city || 'Ho Chi Minh City').trim();

      if (!email || !email.includes('@')) {
        return res.status(400).json({ error: 'Email không hợp lệ.' });
      }
      if (password.length < 6) {
        return res.status(400).json({ error: 'Mật khẩu phải có ít nhất 6 ký tự.' });
      }
      if (!fullName) {
        return res.status(400).json({ error: 'Vui lòng nhập họ tên.' });
      }

      const existing = await db.get('SELECT id FROM users WHERE email = ?', [email]);
      if (existing) {
        return res.status(409).json({ error: 'Email này đã được đăng ký.' });
      }

      const cityObj = VIETNAM_CITIES.find((c) => c.name === cityName) || VIETNAM_CITIES[0];
      const passwordHash = await bcrypt.hash(password, 10);

      const user = await db.get(
        `INSERT INTO users (email, password_hash, full_name, city, latitude, longitude)
         VALUES (?, ?, ?, ?, ?, ?)
         RETURNING *`,
        [email, passwordHash, fullName, cityObj.name, cityObj.latitude, cityObj.longitude]
      );

      const token = jwt.sign({ sub: user.id, email: user.email }, jwtSecret, { expiresIn: '30d' });
      return res.status(201).json({ token, user: sanitizeUser(user) });
    })
  );

  router.post(
    '/login',
    asyncHandler(async (req, res) => {
      const email = String(req.body?.email || '').trim().toLowerCase();
      const password = String(req.body?.password || '');

      if (!email || !password) {
        return res.status(400).json({ error: 'Vui lòng nhập email và mật khẩu.' });
      }

      const user = await db.get('SELECT * FROM users WHERE email = ?', [email]);
      if (!user) {
        return res.status(401).json({ error: 'Sai email hoặc mật khẩu.' });
      }

      const matched = await bcrypt.compare(password, user.password_hash);
      if (!matched) {
        return res.status(401).json({ error: 'Sai email hoặc mật khẩu.' });
      }

      const token = jwt.sign({ sub: user.id, email: user.email }, jwtSecret, { expiresIn: '30d' });
      return res.json({ token, user: sanitizeUser(user) });
    })
  );

  router.get(
    '/me',
    requireAuth,
    asyncHandler(async (req, res) => {
      const user = await db.get('SELECT * FROM users WHERE id = ?', [req.user.id]);
      if (!user) {
        return res.status(404).json({ error: 'Không tìm thấy tài khoản.' });
      }
      return res.json({ user: sanitizeUser(user), cities: VIETNAM_CITIES });
    })
  );

  router.put(
    '/me',
    requireAuth,
    asyncHandler(async (req, res) => {
      const current = await db.get('SELECT * FROM users WHERE id = ?', [req.user.id]);
      if (!current) {
        return res.status(404).json({ error: 'Không tìm thấy tài khoản.' });
      }

      const fullName = String(req.body?.fullName || current.full_name).trim();
      const requestedCity = req.body?.city;
      let city = current.city;
      let latitude = current.latitude;
      let longitude = current.longitude;

      if (requestedCity) {
        const matched = VIETNAM_CITIES.find((c) => c.name === requestedCity);
        if (matched) {
          city = matched.name;
          latitude = matched.latitude;
          longitude = matched.longitude;
        } else {
          city = String(requestedCity).trim();
        }
      }

      if (req.body?.latitude !== undefined && req.body?.longitude !== undefined) {
        latitude = Number(req.body.latitude);
        longitude = Number(req.body.longitude);
      }

      const updated = await db.get(
        `UPDATE users
         SET full_name = ?, city = ?, latitude = ?, longitude = ?, updated_at = CURRENT_TIMESTAMP
         WHERE id = ?
         RETURNING *`,
        [fullName, city, latitude, longitude, req.user.id]
      );

      return res.json({ user: sanitizeUser(updated) });
    })
  );

  return router;
}
