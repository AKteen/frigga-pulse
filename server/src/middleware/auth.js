const jwt = require('jsonwebtoken');
const { getEnv, JWT_ALGORITHM } = require('../config/env');
const { User } = require('../models/User');
const { AppError } = require('./errorHandler');

async function requireAuth(req, _res, next) {
  try {
    const { authCookieName, jwtSecret } = getEnv();
    const token = req.cookies && req.cookies[authCookieName];

    if (!token) {
      return next(new AppError(401, 'Authentication required'));
    }

    if (!jwtSecret) {
      return next(new AppError(500, 'Server authentication misconfiguration'));
    }

    let payload;
    try {
      payload = jwt.verify(token, jwtSecret, { algorithms: [JWT_ALGORITHM] });
    } catch {
      return next(new AppError(401, 'Invalid or expired authentication token'));
    }

    const user = await User.findById(payload.sub);
    if (!user) {
      return next(new AppError(401, 'Authentication required'));
    }

    // Reject tokens issued before the user's last logout (server-side revocation).
    if ((payload.tokenVersion ?? 0) !== (user.tokenVersion ?? 0)) {
      return next(new AppError(401, 'Invalid or expired authentication token'));
    }

    req.user = user;
    return next();
  } catch (err) {
    return next(err);
  }
}

function requireRole(...allowedRoles) {
  return (req, _res, next) => {
    if (!req.user) {
      return next(new AppError(401, 'Authentication required'));
    }
    if (!allowedRoles.includes(req.user.role)) {
      return next(new AppError(403, 'Forbidden: insufficient permissions'));
    }
    return next();
  };
}

module.exports = { requireAuth, requireRole };
