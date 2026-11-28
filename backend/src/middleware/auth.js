import jwt from 'jsonwebtoken';

/**
 * Verifies the Bearer JWT token and attaches req.user = { id, email }.
 */
export function createAuthMiddleware(jwtSecret) {
  return function requireAuth(req, res, next) {
    const header = req.headers.authorization || '';
    const token = header.startsWith('Bearer ') ? header.slice(7).trim() : null;

    if (!token) {
      return res.status(401).json({ error: 'Chưa đăng nhập (thiếu token xác thực).' });
    }

    try {
      const payload = jwt.verify(token, jwtSecret);
      req.user = { id: payload.sub, email: payload.email };
      return next();
    } catch {
      return res.status(401).json({ error: 'Phiên đăng nhập hết hạn hoặc không hợp lệ.' });
    }
  };
}
