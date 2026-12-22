const { rateLimit } = require('express-rate-limit');

// Limiters are bypassed under NODE_ENV=test so integration suites stay deterministic.
// Set RATE_LIMIT_TEST=true to exercise the limiter inside tests.
function shouldSkip() {
  return process.env.NODE_ENV === 'test' && process.env.RATE_LIMIT_TEST !== 'true';
}

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  skip: shouldSkip,
  handler: (_req, res) => {
    res.status(429).json({
      success: false,
      message: 'Too many authentication attempts, please try again later.',
      errors: [],
    });
  },
});

const apiLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 120,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  skip: shouldSkip,
  handler: (_req, res) => {
    res.status(429).json({
      success: false,
      message: 'Too many requests, please slow down.',
      errors: [],
    });
  },
});

module.exports = { authLimiter, apiLimiter };
