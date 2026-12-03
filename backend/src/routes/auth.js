import crypto from 'node:crypto';
import express from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { VIETNAM_CITIES } from '../services/weatherService.js';
import { seedDemoWorkspace } from '../services/demoSeedService.js';
import {
  GOOGLE_LOGIN_SCOPES,
  GOOGLE_WORKSPACE_SCOPES,
  buildGoogleConnectAuthUrl,
  buildGoogleLoginAuthUrl,
  disconnectGoogleAccount,
  exchangeGoogleCode,
  fetchGoogleUserInfo,
  getValidGoogleAccessToken,
  hasCalendarScope,
  hasGmailReadScope,
  isGoogleAuthConfigured,
  persistGoogleOAuthTokens,
  resolveAppBaseUrl,
  resolveGoogleAuthRedirectUri
} from '../services/googleAuthService.js';
import { syncGoogleCalendarForUser } from '../services/googleCalendarService.js';
import { syncGmailInboxForUser } from '../services/emailSyncService.js';

async function runInitialWorkspaceSyncWithTimeout(store, userCtx, { accessToken, grantedScopes, calendarId = 'primary', email = '' }) {
  const canCal = hasCalendarScope(grantedScopes);
  const canGmail = hasGmailReadScope(grantedScopes);
  if ((!canCal && !canGmail) || !accessToken) return;

  const jobs = [];
  if (canCal) {
    jobs.push(syncGoogleCalendarForUser(store, userCtx, { accessToken, calendarId }).catch(() => null));
  }
  if (canGmail) {
    jobs.push(syncGmailInboxForUser(store, userCtx, { accessToken, email, limit: 15 }).catch(() => null));
  }
  if (jobs.length === 0) return;

  try {
    await Promise.race([
      Promise.allSettled(jobs),
      new Promise((resolve) => setTimeout(resolve, 4500))
    ]);
  } catch {
    // Never fail or block OAuth redirect on background sync error
  }
}
import { resolveAuthUserFromToken } from '../middleware/auth.js';
import { asyncHandler } from '../middleware/asyncHandler.js';
import { sanitizeUser } from '../store.js';

export function createAuthRouter(store, jwtSecret, requireAuth) {
  const router = express.Router();
  let activeGuestPromise = null;

  router.get('/google', (req, res) => {
    const baseUrl = resolveAppBaseUrl(req);
    const frontendUrl = String(process.env.FRONTEND_URL || baseUrl || '').replace(/\/+$/, '');
    const wantsJson = req.query?.format === 'json' || String(req.headers.accept || '').includes('application/json');

    if (!isGoogleAuthConfigured()) {
      const msg = 'Chưa cấu hình GOOGLE_CLIENT_ID hoặc GOOGLE_CLIENT_SECRET trên máy chủ.';
      if (wantsJson) {
        return res.status(503).json({ error: msg });
      }
      return res.redirect(`${frontendUrl || ''}/?auth_error=${encodeURIComponent(msg)}`);
    }

    const state = jwt.sign(
      {
        nonce: crypto.randomBytes(12).toString('hex'),
        purpose: 'google_oauth',
        mode: 'login',
        origin: baseUrl
      },
      jwtSecret,
      { expiresIn: '15m' }
    );
    const authUrl = buildGoogleLoginAuthUrl(state, baseUrl);
    if (wantsJson) {
      return res.json({ authUrl, scopes: GOOGLE_LOGIN_SCOPES, mode: 'login' });
    }
    return res.redirect(authUrl);
  });

  router.get(
    '/google/connect',
    asyncHandler(async (req, res) => {
      const baseUrl = resolveAppBaseUrl(req);
      const frontendUrl = String(process.env.FRONTEND_URL || baseUrl || '').replace(/\/+$/, '');
      const wantsJson = req.query?.format === 'json' || String(req.headers.accept || '').includes('application/json');

      const header = req.headers.authorization || '';
      const bearerToken = header.startsWith('Bearer ') ? header.slice(7).trim() : '';
      const queryToken = String(req.query?.token || '').trim();
      const rawJwt = bearerToken || queryToken;

      let authUser = null;
      try {
        authUser = await resolveAuthUserFromToken(store, jwtSecret, rawJwt);
      } catch {
        authUser = null;
      }

      if (!authUser?.id) {
        const msg = 'Vui lòng đăng nhập lại trước khi kết nối Google Calendar & Gmail.';
        if (wantsJson) {
          return res.status(401).json({ error: msg });
        }
        return res.redirect(`${frontendUrl || ''}/?auth_error=${encodeURIComponent(msg)}`);
      }

      if (!isGoogleAuthConfigured()) {
        const msg = 'Chưa cấu hình GOOGLE_CLIENT_ID hoặc GOOGLE_CLIENT_SECRET trên máy chủ.';
        if (wantsJson) {
          return res.status(503).json({ error: msg });
        }
        return res.redirect(`${frontendUrl || ''}/?auth_error=${encodeURIComponent(msg)}`);
      }

      const state = jwt.sign(
        {
          nonce: crypto.randomBytes(12).toString('hex'),
          purpose: 'google_oauth',
          mode: 'connect',
          userId: authUser.id,
          origin: baseUrl
        },
        jwtSecret,
        { expiresIn: '15m' }
      );
      const authUrl = buildGoogleConnectAuthUrl(state, baseUrl);
      if (wantsJson) {
        return res.json({ authUrl, scopes: GOOGLE_WORKSPACE_SCOPES, mode: 'connect' });
      }
      return res.redirect(authUrl);
    })
  );

  router.get(
    '/google/callback',
    asyncHandler(async (req, res) => {
      const baseUrl = resolveAppBaseUrl(req);
      const frontendUrl = String(process.env.FRONTEND_URL || baseUrl || '').replace(/\/+$/, '');
      const { code, state, error: oauthError } = req.query || {};

      if (oauthError) {
        const msg =
          oauthError === 'access_denied'
            ? 'Bạn đã hủy cấp quyền Google.'
            : `Kết nối Google không thành công (${String(oauthError)}).`;
        return res.redirect(`${frontendUrl}/?auth_error=${encodeURIComponent(msg)}`);
      }

      if (!code || !state) {
        return res.redirect(
          `${frontendUrl}/?auth_error=${encodeURIComponent('Thiếu mã xác thực hoặc trạng thái CSRF từ Google.')}`
        );
      }

      try {
        const decodedState = jwt.verify(String(state), jwtSecret);
        if (decodedState?.purpose !== 'google_oauth' && decodedState?.purpose !== 'google_combined_auth') {
          throw new Error('CSRF state không hợp lệ.');
        }

        const redirectOrigin = decodedState.origin || baseUrl;
        const redirectUri = resolveGoogleAuthRedirectUri(redirectOrigin);
        const tokens = await exchangeGoogleCode(String(code), redirectUri);
        if (!tokens?.access_token) {
          throw new Error('Google không trả về access token hợp lệ.');
        }

        const expiryMs = Date.now() + Number(tokens.expires_in || 3600) * 1000;
        const mode = decodedState?.mode === 'connect' ? 'connect' : 'login';

        if (mode === 'connect') {
          const targetUserId = decodedState?.userId || decodedState?.sub;
          if (!targetUserId) {
            throw new Error('Thiếu thông tin tài khoản liên kết Google Workspace.');
          }
          const adminSb = store.mode === 'supabase-api' ? store.getAdminClient?.() : undefined;
          const user = await store.getUserById(
            store.mode === 'supabase-api' ? { id: targetUserId, sb: adminSb } : { id: targetUserId }
          );
          if (!user) {
            throw new Error('Không tìm thấy tài khoản người dùng để liên kết Google Workspace.');
          }
          const userCtx =
            store.mode === 'supabase-api'
              ? { id: user.id, authUid: user.auth_uid, email: user.email, sb: adminSb }
              : { id: user.id, email: user.email };

          const grantedScopes = tokens.scope || GOOGLE_WORKSPACE_SCOPES.join(' ');
          await persistGoogleOAuthTokens(store, userCtx, {
            accessToken: tokens.access_token,
            refreshToken: tokens.refresh_token || '',
            expiryMs,
            scopes: grantedScopes
          });

          await runInitialWorkspaceSyncWithTimeout(store, userCtx, {
            accessToken: tokens.access_token,
            grantedScopes,
            calendarId: user.google_calendar_id || 'primary',
            email: user.email
          });

          return res.redirect(`${frontendUrl}/?google_workspace_connected=1`);
        }

        const profile = await fetchGoogleUserInfo(tokens.access_token);
        if (!profile?.email) {
          throw new Error('Tài khoản Google chưa cung cấp địa chỉ email hợp lệ.');
        }

        const user = await store.upsertGoogleUser({
          googleId: profile.sub,
          email: profile.email,
          fullName: profile.name || profile.given_name || profile.email.split('@')[0],
          avatarUrl: profile.picture || '',
          cityObj: VIETNAM_CITIES[0]
        });

        const userCtx =
          store.mode === 'supabase-api'
            ? { id: user.id, authUid: user.auth_uid, email: user.email, sb: store.getAdminClient?.() }
            : { id: user.id, email: user.email };

        const loginGrantedScopes = tokens.scope || GOOGLE_LOGIN_SCOPES.join(' ');
        await persistGoogleOAuthTokens(store, userCtx, {
          accessToken: tokens.access_token,
          refreshToken: tokens.refresh_token || '',
          expiryMs,
          scopes: loginGrantedScopes
        });

        await runInitialWorkspaceSyncWithTimeout(store, userCtx, {
          accessToken: tokens.access_token,
          grantedScopes: loginGrantedScopes,
          calendarId: user.google_calendar_id || 'primary',
          email: user.email
        });

        const appToken = jwt.sign(
          { sub: user.id, email: user.email, authProvider: 'google' },
          jwtSecret,
          { expiresIn: '7d' }
        );

        return res.redirect(
          `${frontendUrl}/?auth_token=${encodeURIComponent(appToken)}&google_connected=1`
        );
      } catch (err) {
        const reason = err?.message || 'Không thể hoàn tất đăng nhập Google.';
        return res.redirect(`${frontendUrl}/?auth_error=${encodeURIComponent(reason)}`);
      }
    })
  );

  router.get(
    '/google/status',
    requireAuth,
    asyncHandler(async (req, res) => {
      const user = await store.getUserById(req.user);
      let tokenState = {
        connected: false,
        hasCalendarScope: false,
        hasGmailScope: false,
        email: user?.email || req.user?.email || ''
      };
      try {
        tokenState = await getValidGoogleAccessToken(store, req.user);
      } catch {
        // Keep safe disconnected state if refresh token was revoked
      }

      return res.json({
        googleOAuthConfigured: isGoogleAuthConfigured(),
        connected: Boolean(tokenState.connected),
        hasCalendarScope: Boolean(tokenState.hasCalendarScope),
        hasGmailScope: Boolean(tokenState.hasGmailScope),
        email: tokenState.email || user?.email || '',
        avatarUrl: user?.avatar_url || '',
        authProvider: user?.auth_provider || 'local'
      });
    })
  );

  router.post(
    '/google/disconnect',
    requireAuth,
    asyncHandler(async (req, res) => {
      await disconnectGoogleAccount(store, req.user);
      return res.json({ ok: true, connected: false });
    })
  );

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
