const { getEnv } = require('../config/env');
const { AppError } = require('./errorHandler');

const MUTATION_METHODS = new Set(['POST', 'PATCH', 'PUT', 'DELETE']);

function csrfProtection(req, _res, next) {
  if (!MUTATION_METHODS.has(req.method)) {
    return next();
  }

  const { clientUrl } = getEnv();
  const origin = req.headers.origin;

  if (origin) {
    const normalizedOrigin = origin.replace(/\/+$/, '');
    if (normalizedOrigin !== clientUrl) {
      return next(new AppError(403, 'Forbidden: invalid request origin'));
    }
  } else if (req.headers.referer) {
    try {
      const refererOrigin = new URL(req.headers.referer).origin.replace(/\/+$/, '');
      if (refererOrigin !== clientUrl) {
        return next(new AppError(403, 'Forbidden: invalid request origin'));
      }
    } catch {
      return next(new AppError(403, 'Forbidden: invalid request origin'));
    }
  }

  const contentLength = Number(req.headers['content-length'] || 0);
  const hasBody = contentLength > 0 || Boolean(req.headers['transfer-encoding']);
  const contentType = req.headers['content-type'] || '';

  if (hasBody && !contentType.toLowerCase().includes('application/json')) {
    return next(new AppError(400, 'Content-Type must be application/json'));
  }

  return next();
}

module.exports = { csrfProtection };
