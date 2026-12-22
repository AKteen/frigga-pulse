const dotenv = require('dotenv');

dotenv.config();

function parseTrustProxy(nodeEnv) {
  const raw = process.env.TRUST_PROXY;
  const fallback = nodeEnv === 'production' ? 1 : 0;
  if (raw === undefined || raw === '') return fallback;
  const hops = Number(raw);
  if (!Number.isInteger(hops) || hops < 0 || hops > 10) {
    throw new Error('TRUST_PROXY must be an integer between 0 and 10');
  }
  return hops;
}

function getEnv() {
  const nodeEnv = process.env.NODE_ENV || 'development';
  return {
    nodeEnv,
    trustProxy: parseTrustProxy(nodeEnv),
    port: Number(process.env.PORT) || 5000,
    mongodbUri: process.env.MONGODB_URI || '',
    jwtSecret: process.env.JWT_SECRET || '',
    jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
    clientUrl: (process.env.CLIENT_URL || 'http://localhost:5173').replace(/\/+$/, ''),
    adminName: process.env.ADMIN_NAME || 'Admin',
    adminEmail: process.env.ADMIN_EMAIL || '',
    adminPassword: process.env.ADMIN_PASSWORD || '',
    authCookieName: 'pulse_token',
  };
}

// Pinned signing algorithm; used for both jwt.sign and jwt.verify to prevent algorithm confusion.
const JWT_ALGORITHM = 'HS256';

module.exports = { getEnv, JWT_ALGORITHM };
