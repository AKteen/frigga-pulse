const { getEnv } = require('../config/env');
const { registerSchema, loginSchema } = require('../validators/auth.validator');
const { registerEngineer, loginUser, listEngineers } = require('../services/auth.service');

const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;

function getCookieOptions() {
  const { nodeEnv } = getEnv();
  return {
    httpOnly: true,
    sameSite: 'lax',
    secure: nodeEnv === 'production',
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

function logout(_req, res) {
  const { authCookieName } = getEnv();
  res.clearCookie(authCookieName, getCookieOptions());

  return res.status(200).json({
    success: true,
    message: 'Logged out successfully',
    data: {},
  });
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
