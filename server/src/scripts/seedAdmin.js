const bcrypt = require('bcryptjs');
const { getEnv } = require('../config/env');
const { connectDB, disconnectDB } = require('../config/db');
const { User } = require('../models/User');
const { BCRYPT_SALT_ROUNDS } = require('../services/auth.service');

async function seedAdmin(overrides = {}) {
  const env = getEnv();
  const name = (overrides.name || env.adminName || 'Admin').trim();
  const email = (overrides.email || env.adminEmail || '').trim().toLowerCase();
  const password = overrides.password || env.adminPassword || '';

  if (!email) {
    throw new Error('ADMIN_EMAIL is required to seed admin user');
  }
  if (!password || password.length < 8) {
    throw new Error('ADMIN_PASSWORD (at least 8 characters) is required to seed admin user');
  }

  const existing = await User.findOne({ email });
  if (existing) {
    return { created: false, user: existing.toJSON() };
  }

  const passwordHash = await bcrypt.hash(password, BCRYPT_SALT_ROUNDS);
  const admin = await User.create({
    name,
    email,
    passwordHash,
    role: 'admin',
  });

  return { created: true, user: admin.toJSON() };
}

if (require.main === module) {
  (async () => {
    try {
      const { mongodbUri } = getEnv();
      await connectDB(mongodbUri);
      const { created, user } = await seedAdmin();
      if (created) {
        console.log(`Seeded admin account: ${user.email}`);
      } else {
        console.log(`Admin account already exists: ${user.email}`);
      }
      await disconnectDB();
      process.exit(0);
    } catch (err) {
      console.error('Admin seed failed:', err.message);
      await disconnectDB();
      process.exit(1);
    }
  })();
}

module.exports = { seedAdmin };
