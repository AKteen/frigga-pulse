const { getEnv } = require('../config/env');
const { AppError } = require('./errorHandler');

const MUTATION_METHODS = new Set(['POST', 'PATCH', 'PUT', 'DELETE']);
const CSRF_HEADER = 'x-requested-with';
const CSRF_HEADER_VALUE = 'xmlhttprequest';

function csrfProtection(req, _res, next) {
  if (!MUTATION_METHODS.has(req.method)) {
    return next();
  }

  const { clientUrl, nodeEnv } = getEnv();
  const isProduction = nodeEnv === 'production';
  const origin = req.headers.origin;
  const referer = req.headers.referer;

  if (origin) {
    const normalizedOrigin = origin.replace(/\/+$/, '');
    if (normalizedOrigin !== clientUrl) {
      return next(new AppError(403, 'Forbidden: invalid request origin'));
    }
  } else if (referer) {
    try {
      const refererOrigin = new URL(referer).origin.replace(/\/+$/, '');
      if (refererOrigin !== clientUrl) {
        return next(new AppError(403, 'Forbidden: invalid request origin'));
      }
    } catch {
      return next(new AppError(403, 'Forbidden: invalid request origin'));
    }
  } else if (isProduction) {
    // Fail closed in production: mutations must identify their origin.
    return next(new AppError(403, 'Forbidden: missing request origin'));
  }

  if (isProduction) {
    const headerValue = String(req.headers[CSRF_HEADER] || '').toLowerCase();
    if (headerValue !== CSRF_HEADER_VALUE) {
      return next(new AppError(403, 'Forbidden: missing CSRF protection header'));
    }
  }

  const contentLength = Number(req.headers['content-length'] || 0);
  const hasBody = contentLength > 0 || Boolean(req.headers['transfer-encoding']);

  if (hasBody && !req.is('application/json')) {
    return next(new AppError(400, 'Content-Type must be application/json'));
  }

  return next();
}

module.exports = { csrfProtection };
