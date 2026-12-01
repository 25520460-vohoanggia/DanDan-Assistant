/**
 * Lightweight in-memory sliding-window rate limiter per client IP to protect LLM quota.
 */
export function createRateLimiter({ windowMs = 60_000, maxRequests = 30, bypassInTest = true } = {}) {
  const buckets = new Map();

  return function rateLimitMiddleware(req, res, next) {
    if (bypassInTest && (process.env.NODE_ENV === 'test' || process.env.DISABLE_RATE_LIMIT === 'true')) {
      return next();
    }

    const now = Date.now();
    const key = String(req.headers['x-forwarded-for'] || req.ip || 'unknown').split(',')[0].trim();
    const entry = buckets.get(key) || [];
    const recent = entry.filter((ts) => now - ts < windowMs);

    if (recent.length >= maxRequests) {
      return res.status(429).json({
        error: 'Bạn thao tác AI hơi nhanh. Vui lòng đợi vài giây rồi thử lại.'
      });
    }

    recent.push(now);
    buckets.set(key, recent);

    if (buckets.size > 500) {
      for (const [k, list] of buckets.entries()) {
        if (list.every((ts) => now - ts >= windowMs)) {
          buckets.delete(k);
        }
      }
    }

    return next();
  };
}
