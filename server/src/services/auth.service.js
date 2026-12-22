const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { getEnv, JWT_ALGORITHM } = require('../config/env');
const { User } = require('../models/User');
const { AppError } = require('../middleware/errorHandler');

const BCRYPT_SALT_ROUNDS = 10;

function signAuthToken(user) {
  const { jwtSecret, jwtExpiresIn } = getEnv();
  if (!jwtSecret) {
    throw new AppError(500, 'JWT_SECRET is not configured');
  }
  return jwt.sign(
    {
      sub: user._id.toString(),
      role: user.role,
      tokenVersion: user.tokenVersion ?? 0,
    },
    jwtSecret,
    {
      algorithm: JWT_ALGORITHM,
      expiresIn: jwtExpiresIn,
    }
  );
}

// Invalidates every JWT previously issued to this user.
async function revokeUserTokens(userId) {
  await User.updateOne({ _id: userId }, { $inc: { tokenVersion: 1 } });
}

async function registerEngineer({ name, email, password }) {
  const normalizedEmail = email.trim().toLowerCase();

  const existing = await User.findOne({ email: normalizedEmail });
  if (existing) {
    throw new AppError(409, 'An account with this email already exists', [
      { field: 'email', message: 'Email is already registered' },
    ]);
  }

  const passwordHash = await bcrypt.hash(password, BCRYPT_SALT_ROUNDS);

  // Public registration always creates an engineer; never trust client-supplied roles.
  const user = await User.create({
    name: name.trim(),
    email: normalizedEmail,
    passwordHash,
    role: 'engineer',
  });

  const token = signAuthToken(user);
  return { user: user.toJSON(), token };
}

async function loginUser({ email, password }) {
  const normalizedEmail = email.trim().toLowerCase();

  const user = await User.findOne({ email: normalizedEmail }).select('+passwordHash');
  if (!user) {
    throw new AppError(401, 'Invalid email or password');
  }

  const isMatch = await bcrypt.compare(password, user.passwordHash);
  if (!isMatch) {
    throw new AppError(401, 'Invalid email or password');
  }

  const token = signAuthToken(user);
  return { user: user.toJSON(), token };
}

async function listEngineers() {
  const engineers = await User.find({ role: 'engineer' }).sort({ name: 1 });
  return engineers.map((u) => u.toJSON());
}

module.exports = {
  BCRYPT_SALT_ROUNDS,
  registerEngineer,
  loginUser,
  listEngineers,
  revokeUserTokens,
};
