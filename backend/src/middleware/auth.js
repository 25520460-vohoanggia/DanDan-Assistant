import jwt from 'jsonwebtoken';

/**
 * Verifies the Bearer token against either Supabase Auth (when store.mode === 'supabase-api')
 * or local JWT secret (for Direct Postgres / SQLite modes).
 */
export async function resolveAuthUserFromToken(store, jwtSecret, token) {
  const cleanToken = String(token || '').trim();
  if (!cleanToken) return null;

  if (store.mode === 'supabase-api') {
    return store.verifyBearerToken(cleanToken, jwtSecret);
  }

  const payload = jwt.verify(cleanToken, jwtSecret);
  const userRow = await store.getUserById({ id: payload.sub });
  if (!userRow) return null;
  return { id: userRow.id, email: userRow.email };
}

export function createAuthMiddleware(store, jwtSecret) {
  return async function requireAuth(req, res, next) {
    const header = req.headers.authorization || '';
    const token = header.startsWith('Bearer ') ? header.slice(7).trim() : null;

    if (!token) {
      return res.status(401).json({ error: 'Chưa đăng nhập (thiếu token xác thực).' });
    }

    try {
      const resolved = await resolveAuthUserFromToken(store, jwtSecret, token);
      if (!resolved) {
        return res.status(401).json({
          error:
            store.mode === 'supabase-api'
              ? 'Phiên đăng nhập Supabase hết hạn hoặc không hợp lệ.'
              : 'Phiên đăng nhập không còn hợp lệ trong cơ sở dữ liệu, vui lòng đăng nhập lại.'
        });
      }
      req.user = resolved;
      return next();
    } catch {
      return res.status(401).json({ error: 'Phiên đăng nhập hết hạn hoặc không hợp lệ.' });
    }
  };
}
