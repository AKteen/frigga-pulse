const jwt = require('jsonwebtoken');
const { getEnv, JWT_ALGORITHM } = require('../config/env');
const { registerSchema, loginSchema } = require('../validators/auth.validator');
const {
  registerEngineer,
  loginUser,
  listEngineers,
  revokeUserTokens,
} = require('../services/auth.service');

const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;

function getCookieOptions() {
  const { nodeEnv } = getEnv();
  const isProd = nodeEnv === 'production';
  return {
    httpOnly: true,
    sameSite: isProd ? 'none' : 'lax',
    secure: isProd,
    path: '/',
  };
}

async function register(req, res, next) {
  try {
    const parsed = registerSchema.parse(req.body);
    const { user, token } = await registerEngineer(parsed);
    const { authCookieName } = getEnv();

    res.cookie(authCookieName, token, {
      ...getCookieOptions(),
      maxAge: SEVEN_DAYS_MS,
    });

    return res.status(201).json({
      success: true,
      message: 'Engineer registered successfully',
      data: { user },
    });
  } catch (err) {
    return next(err);
  }
}

async function login(req, res, next) {
  try {
    const parsed = loginSchema.parse(req.body);
    const { user, token } = await loginUser(parsed);
    const { authCookieName } = getEnv();

    res.cookie(authCookieName, token, {
      ...getCookieOptions(),
      maxAge: SEVEN_DAYS_MS,
    });

    return res.status(200).json({
      success: true,
      message: 'Logged in successfully',
      data: { user },
    });
  } catch (err) {
    return next(err);
  }
}

async function logout(req, res, next) {
  try {
    const { authCookieName, jwtSecret } = getEnv();
    const token = req.cookies && req.cookies[authCookieName];

    if (token && jwtSecret) {
      try {
        const payload = jwt.verify(token, jwtSecret, { algorithms: [JWT_ALGORITHM] });
        await revokeUserTokens(payload.sub);
      } catch {
        // Expired or invalid tokens are already unusable; nothing to revoke.
      }
    }

    res.clearCookie(authCookieName, getCookieOptions());

    return res.status(200).json({
      success: true,
      message: 'Logged out successfully',
      data: {},
    });
  } catch (err) {
    return next(err);
  }
}

function me(req, res) {
  return res.status(200).json({
    success: true,
    message: 'Current user fetched',
    data: { user: req.user.toJSON() },
  });
}

async function getEngineers(_req, res, next) {
  try {
    const engineers = await listEngineers();
    return res.status(200).json({
      success: true,
      message: 'Engineers fetched',
      data: { users: engineers },
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  register,
  login,
  logout,
  me,
  getEngineers,
};
