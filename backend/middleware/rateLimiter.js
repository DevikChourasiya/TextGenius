const { AppError } = require('./errorHandler');

/**
 * Lightweight in-memory sliding-window rate limiter middleware.
 * Protects the AI generation endpoint from accidental rapid bursts or abuse.
 */
const requestStore = new Map();

function createRateLimiter(options = {}) {
  return function rateLimiter(req, res, next) {
    const windowMs =
      options.windowMs ||
      Number(process.env.RATE_LIMIT_WINDOW_MS) ||
      60 * 1000;
    const maxRequests =
      options.maxRequests ||
      Number(process.env.RATE_LIMIT_MAX_REQUESTS) ||
      20;

    const clientIp =
      req.ip ||
      req.headers['x-forwarded-for']?.split(',')[0]?.trim() ||
      req.socket?.remoteAddress ||
      'unknown';

    const now = Date.now();
    const windowStart = now - windowMs;

    const timestamps = (requestStore.get(clientIp) || []).filter((ts) => ts > windowStart);

    if (timestamps.length >= maxRequests) {
      const oldestTimestamp = timestamps[0];
      const retryAfterSeconds = Math.max(1, Math.ceil((oldestTimestamp + windowMs - now) / 1000));

      res.set('Retry-After', String(retryAfterSeconds));
      res.set('X-RateLimit-Limit', String(maxRequests));
      res.set('X-RateLimit-Remaining', '0');

      return next(
        new AppError(
          `Too many generation requests. Please wait ${retryAfterSeconds} second(s) before trying again.`,
          429,
          'RATE_LIMIT_EXCEEDED',
          { retryAfterSeconds }
        )
      );
    }

    timestamps.push(now);
    requestStore.set(clientIp, timestamps);

    res.set('X-RateLimit-Limit', String(maxRequests));
    res.set('X-RateLimit-Remaining', String(Math.max(0, maxRequests - timestamps.length)));

    return next();
  };
}

/**
 * Clears rate limiter history (useful in automated tests).
 */
function resetRateLimiter() {
  requestStore.clear();
}

module.exports = {
  createRateLimiter,
  resetRateLimiter,
};
