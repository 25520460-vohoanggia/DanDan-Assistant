import express from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { VIETNAM_CITIES } from '../services/weatherService.js';
import { seedDemoWorkspace } from '../services/demoSeedService.js';
import { asyncHandler } from '../middleware/asyncHandler.js';
import { sanitizeUser } from '../store.js';

export function createAuthRouter(store, jwtSecret, requireAuth) {
  const router = express.Router();
  let activeGuestPromise = null;

  router.post(
    '/guest',
    asyncHandler(async (req, res) => {
      const shouldSeedDemo = req.body?.seedDemo === true;
      if (activeGuestPromise && !shouldSeedDemo) {
        const result = await activeGuestPromise;
        return res.json(result);
      }

      const runGuestAuth = (async () => {
        const guestEmail = (process.env.GUEST_DEMO_EMAIL || 'guest.user@lifeos.local').trim().toLowerCase();
        const guestPassword = process.env.GUEST_DEMO_PASSWORD || 'LifeOSUser#2026';
        const guestName = 'Người dùng DanDan';
        const guestCity = 'Ho Chi Minh City';

        if (store.mode === 'supabase-api') {
          const authData = await store.loginOrCreateGuestSupabase({
            email: guestEmail,
            password: guestPassword,
            fullName: guestName,
            city: guestCity
          });
          if (shouldSeedDemo) {
            await seedDemoWorkspace(store, authData.userCtx, { resetFirst: false });
          }
          return { token: authData.token, user: authData.user, isGuest: true };
        }

        let user = await store.findUserByEmail(guestEmail);
        if (!user) {
          const cityObj = VIETNAM_CITIES[0];
          const passwordHash = await bcrypt.hash(guestPassword, 8);
          try {
            user = await store.createLocalUser({
              email: guestEmail,
              passwordHash,
              fullName: guestName,
              cityObj
            });
          } catch {
            user = await store.findUserByEmail(guestEmail);
          }
        }

        const userCtx = { id: user.id, email: user.email };
        if (shouldSeedDemo) {
          await seedDemoWorkspace(store, userCtx, { resetFirst: false });
        }
        const token = jwt.sign({ sub: user.id, email: user.email, isGuest: true }, jwtSecret, { expiresIn: '7d' });
        return { token, user: sanitizeUser(user), isGuest: true };
      })();

      if (!shouldSeedDemo) {
        activeGuestPromise = runGuestAuth.finally(() => {
          activeGuestPromise = null;
        });
      }

      const payload = await runGuestAuth;
      return res.json(payload);
    })
  );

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

      if (store.mode === 'supabase-api') {
        try {
          const result = await store.registerSupabase({ email, password, fullName, city: cityName });
          if (result.requiresEmailConfirmation) {
            return res.status(202).json(result);
          }
          return res.status(201).json(result);
        } catch (err) {
          return res.status(err.status || 400).json({ error: err.message });
        }
      }

      const existing = await store.findUserByEmail(email);
      if (existing) {
        return res.status(409).json({ error: 'Email này đã được đăng ký.' });
      }

      const cityObj = VIETNAM_CITIES.find((c) => c.name === cityName) || VIETNAM_CITIES[0];
      const passwordHash = await bcrypt.hash(password, 10);
      const user = await store.createLocalUser({ email, passwordHash, fullName, cityObj });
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

      if (store.mode === 'supabase-api') {
        try {
          const result = await store.loginSupabase({ email, password });
          return res.json(result);
        } catch (err) {
          return res.status(err.status || 401).json({ error: err.message });
        }
      }

      const user = await store.findUserByEmail(email);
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

  router.post(
    '/forgot-password',
    asyncHandler(async (req, res) => {
      const email = String(req.body?.email || '').trim().toLowerCase();
      if (!email || !email.includes('@')) {
        return res.status(400).json({ error: 'Vui lòng nhập email đã dùng để tạo tài khoản.' });
      }

      if (store.mode !== 'supabase-api') {
        return res.status(400).json({
          error: 'Chức năng gửi email đặt lại mật khẩu chỉ hoạt động khi kết nối Supabase Cloud.'
        });
      }

      const fallbackOrigin = `${req.protocol}://${req.get('host')}`;
      const redirectTo = String(req.body?.redirectTo || process.env.FRONTEND_URL || fallbackOrigin).trim();

      try {
        await store.requestPasswordResetSupabase({ email, redirectTo });
        return res.json({
          ok: true,
          message:
            'Đã gửi email xác thực đặt lại mật khẩu tới Gmail của bạn. Vui lòng kiểm tra Hộp thư đến (hoặc Spam) và bấm vào liên kết.'
        });
      } catch (err) {
        return res.status(err.status || 400).json({
          error: err.message || 'Không thể gửi email đặt lại mật khẩu. Vui lòng thử lại sau ít phút.'
        });
      }
    })
  );

  router.post(
    '/reset-password',
    asyncHandler(async (req, res) => {
      const accessToken = String(req.body?.accessToken || '').trim();
      const newPassword = String(req.body?.newPassword || '');

      if (!accessToken) {
        return res.status(400).json({ error: 'Thiếu mã xác thực khôi phục mật khẩu.' });
      }
      if (newPassword.length < 6) {
        return res.status(400).json({ error: 'Mật khẩu mới phải có ít nhất 6 ký tự.' });
      }
      if (store.mode !== 'supabase-api') {
        return res.status(400).json({ error: 'Chỉ hỗ trợ đặt lại mật khẩu qua link email trên Supabase Cloud.' });
      }

      try {
        await store.completePasswordResetSupabase({ accessToken, newPassword });
        return res.json({
          ok: true,
          message: 'Đổi mật khẩu thành công! Bạn có thể đăng nhập bằng mật khẩu mới ngay bây giờ.'
        });
      } catch (err) {
        return res.status(err.status || 400).json({ error: err.message });
      }
    })
  );

  router.get(
    '/me',
    requireAuth,
    asyncHandler(async (req, res) => {
      const user = await store.getUserById(req.user);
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
      const current = await store.getUserById(req.user);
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

      const updated = await store.updateUserProfile(req.user, { fullName, city, latitude, longitude });
      return res.json({ user: sanitizeUser(updated) });
    })
  );

  return router;
}
