import jwt from 'jsonwebtoken';

/**
 * Verifies the Bearer token against either Supabase Auth (when store.mode === 'supabase-api')
 * or local JWT secret (for Direct Postgres / SQLite modes).
 */
export function createAuthMiddleware(store, jwtSecret) {
  return async function requireAuth(req, res, next) {
    const header = req.headers.authorization || '';
    const token = header.startsWith('Bearer ') ? header.slice(7).trim() : null;

    if (!token) {
      return res.status(401).json({ error: 'Chưa đăng nhập (thiếu token xác thực).' });
    }

    try {
      if (store.mode === 'supabase-api') {
        const verified = await store.verifyBearerToken(token, jwtSecret);
        if (!verified) {
          return res.status(401).json({ error: 'Phiên đăng nhập Supabase hết hạn hoặc không hợp lệ.' });
        }
        req.user = verified;
        return next();
      }

      const payload = jwt.verify(token, jwtSecret);
      const userRow = await store.getUserById({ id: payload.sub });
      if (!userRow) {
        return res.status(401).json({
          error: 'Phiên đăng nhập không còn hợp lệ trong cơ sở dữ liệu, vui lòng đăng nhập lại.'
        });
      }
      req.user = { id: userRow.id, email: userRow.email };
      return next();
    } catch {
      return res.status(401).json({ error: 'Phiên đăng nhập hết hạn hoặc không hợp lệ.' });
    }
  };
}
