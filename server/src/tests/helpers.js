const request = require('supertest');
const app = require('../app');
const { seedAdmin } = require('../scripts/seedAdmin');

const VALID_ORIGIN = 'http://localhost:5173';

async function createAdminAgent({
  name = 'Pulse Admin',
  email = 'admin@example.com',
  password = 'adminPassword123',
} = {}) {
  await seedAdmin({ name, email, password });
  const agent = request.agent(app);
  const res = await agent
    .post('/api/auth/login')
    .set('Origin', VALID_ORIGIN)
    .send({ email, password });
  return { agent, user: res.body.data.user };
}

async function createEngineerAgent({
  name = 'Engineer One',
  email = 'eng1@example.com',
  password = 'password123',
} = {}) {
  const agent = request.agent(app);
  const res = await agent
    .post('/api/auth/register')
    .set('Origin', VALID_ORIGIN)
    .send({ name, email, password });
  return { agent, user: res.body.data.user };
}

async function createSampleIncident(
  agent,
  overrides = {}
) {
  const payload = {
    title: 'Payments API returning 500s',
    description: 'Checkout requests are failing with HTTP 500 after deploy v42.',
    service: 'payments',
    severity: 'SEV1',
    ...overrides,
  };
  const res = await agent
    .post('/api/incidents')
    .set('Origin', VALID_ORIGIN)
    .send(payload);
  return res;
}

module.exports = {
  VALID_ORIGIN,
  createAdminAgent,
  createEngineerAgent,
  createSampleIncident,
};
