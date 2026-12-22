const jwt = require('jsonwebtoken');
const { getEnv } = require('../config/env');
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
      payload = jwt.verify(token, jwtSecret);
    } catch {
      return next(new AppError(401, 'Invalid or expired authentication token'));
    }

    const user = await User.findById(payload.sub);
    if (!user) {
      return next(new AppError(401, 'Authentication required'));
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
