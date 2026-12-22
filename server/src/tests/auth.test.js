const request = require('supertest');
const app = require('../app');
const { User } = require('../models/User');
const { seedAdmin } = require('../scripts/seedAdmin');

const VALID_ORIGIN = 'http://localhost:5173';

describe('Phase 1 — Authentication, Logout, CSRF, Users, and Admin Seed', () => {
  test('registers an engineer successfully, sets HttpOnly cookie, and hides passwordHash', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .set('Origin', VALID_ORIGIN)
      .send({
        name: 'Alice Engineer',
        email: 'Alice@Example.com',
        password: 'password123',
      });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.user.email).toBe('alice@example.com');
    expect(res.body.data.user.role).toBe('engineer');
    expect(res.body.data.user.passwordHash).toBeUndefined();

    const setCookie = res.headers['set-cookie'];
    expect(Array.isArray(setCookie)).toBe(true);
    expect(setCookie[0]).toContain('pulse_token=');
    expect(setCookie[0]).toContain('HttpOnly');
    expect(setCookie[0]).toContain('SameSite=Lax');
  });

  test('rejects duplicate email registration with 409 (case-insensitive)', async () => {
    await request(app)
      .post('/api/auth/register')
      .set('Origin', VALID_ORIGIN)
      .send({
        name: 'Bob',
        email: 'bob@example.com',
        password: 'password123',
      });

    const dup = await request(app)
      .post('/api/auth/register')
      .set('Origin', VALID_ORIGIN)
      .send({
        name: 'Bob Duplicate',
        email: 'BOB@example.com',
        password: 'password123',
      });

    expect(dup.status).toBe(409);
    expect(dup.body.success).toBe(false);
  });

  test('cannot create an admin via public registration even if role is supplied', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .set('Origin', VALID_ORIGIN)
      .send({
        name: 'Sneaky User',
        email: 'sneaky@example.com',
        password: 'password123',
        role: 'admin',
      });

    expect(res.status).toBe(201);
    expect(res.body.data.user.role).toBe('engineer');

    const dbUser = await User.findOne({ email: 'sneaky@example.com' });
    expect(dbUser.role).toBe('engineer');
  });

  test('logs in with valid credentials and returns current user from GET /api/auth/me', async () => {
    await request(app)
      .post('/api/auth/register')
      .set('Origin', VALID_ORIGIN)
      .send({
        name: 'Charlie',
        email: 'charlie@example.com',
        password: 'password123',
      });

    const agent = request.agent(app);
    const loginRes = await agent
      .post('/api/auth/login')
      .set('Origin', VALID_ORIGIN)
      .send({
        email: 'charlie@example.com',
        password: 'password123',
      });

    expect(loginRes.status).toBe(200);
    expect(loginRes.body.success).toBe(true);
    expect(loginRes.body.data.user.email).toBe('charlie@example.com');
    expect(loginRes.body.data.user.passwordHash).toBeUndefined();

    const meRes = await agent.get('/api/auth/me');
    expect(meRes.status).toBe(200);
    expect(meRes.body.data.user.email).toBe('charlie@example.com');
    expect(meRes.body.data.user.role).toBe('engineer');
  });

  test('rejects login with incorrect password (401)', async () => {
    await request(app)
      .post('/api/auth/register')
      .set('Origin', VALID_ORIGIN)
      .send({
        name: 'Dana',
        email: 'dana@example.com',
        password: 'password123',
      });

    const res = await request(app)
      .post('/api/auth/login')
      .set('Origin', VALID_ORIGIN)
      .send({
        email: 'dana@example.com',
        password: 'wrongpassword',
      });

    expect(res.status).toBe(401);
    expect(res.body.success).toBe(false);
  });

  test('protected route rejects missing or invalid token with 401', async () => {
    const missingRes = await request(app).get('/api/auth/me');
    expect(missingRes.status).toBe(401);
    expect(missingRes.body.success).toBe(false);

    const invalidRes = await request(app)
      .get('/api/auth/me')
      .set('Cookie', ['pulse_token=not-a-valid-jwt']);
    expect(invalidRes.status).toBe(401);
    expect(invalidRes.body.success).toBe(false);
  });

  test('admin seed script is idempotent and seeded admin can log in', async () => {
    const first = await seedAdmin({
      name: 'Pulse Admin',
      email: 'admin@example.com',
      password: 'adminPassword123',
    });
    expect(first.created).toBe(true);
    expect(first.user.role).toBe('admin');

    const second = await seedAdmin({
      name: 'Pulse Admin',
      email: 'ADMIN@example.com',
      password: 'adminPassword123',
    });
    expect(second.created).toBe(false);

    const count = await User.countDocuments({ email: 'admin@example.com' });
    expect(count).toBe(1);

    const loginRes = await request(app)
      .post('/api/auth/login')
      .set('Origin', VALID_ORIGIN)
      .send({
        email: 'admin@example.com',
        password: 'adminPassword123',
      });
    expect(loginRes.status).toBe(200);
    expect(loginRes.body.data.user.role).toBe('admin');
  });

  test('logout clears the auth cookie and revokes access to GET /api/auth/me', async () => {
    const agent = request.agent(app);
    await agent
      .post('/api/auth/register')
      .set('Origin', VALID_ORIGIN)
      .send({
        name: 'Eve',
        email: 'eve@example.com',
        password: 'password123',
      });

    const beforeLogout = await agent.get('/api/auth/me');
    expect(beforeLogout.status).toBe(200);

    const logoutRes = await agent
      .post('/api/auth/logout')
      .set('Origin', VALID_ORIGIN);
    expect(logoutRes.status).toBe(200);
    expect(logoutRes.body.success).toBe(true);

    const afterLogout = await agent.get('/api/auth/me');
    expect(afterLogout.status).toBe(401);
  });

  test('rejects mutation with a foreign Origin (403) and non-JSON body (400)', async () => {
    const foreignOriginRes = await request(app)
      .post('/api/auth/login')
      .set('Origin', 'https://evil.example.com')
      .send({
        email: 'anyone@example.com',
        password: 'password123',
      });

    expect(foreignOriginRes.status).toBe(403);
    expect(foreignOriginRes.body.success).toBe(false);

    const formRes = await request(app)
      .post('/api/auth/login')
      .set('Origin', VALID_ORIGIN)
      .set('Content-Type', 'application/x-www-form-urlencoded')
      .send('email=anyone@example.com&password=password123');

    expect(formRes.status).toBe(400);
    expect(formRes.body.success).toBe(false);
  });

  test('GET /api/users is admin-only and returns only engineers', async () => {
    await seedAdmin({
      name: 'Pulse Admin',
      email: 'admin@example.com',
      password: 'adminPassword123',
    });

    const engAgent = request.agent(app);
    await engAgent
      .post('/api/auth/register')
      .set('Origin', VALID_ORIGIN)
      .send({
        name: 'Frank Engineer',
        email: 'frank@example.com',
        password: 'password123',
      });

    const engRes = await engAgent.get('/api/users');
    expect(engRes.status).toBe(403);

    const adminAgent = request.agent(app);
    await adminAgent
      .post('/api/auth/login')
      .set('Origin', VALID_ORIGIN)
      .send({
        email: 'admin@example.com',
        password: 'adminPassword123',
      });

    const adminRes = await adminAgent.get('/api/users');
    expect(adminRes.status).toBe(200);
    expect(adminRes.body.success).toBe(true);
    expect(adminRes.body.data.users).toHaveLength(1);
    expect(adminRes.body.data.users[0].email).toBe('frank@example.com');
    expect(adminRes.body.data.users[0].role).toBe('engineer');
  });
});
