const mongoose = require('mongoose');
const request = require('supertest');
const app = require('../app');
const {
  VALID_ORIGIN,
  createAdminAgent,
  createEngineerAgent,
  createSampleIncident,
} = require('./helpers');

describe('Phase 2 — Incident Creation, Details, Filters, Search, and Pagination', () => {
  test('rejects unauthenticated access to incident endpoints (401)', async () => {
    const listRes = await request(app).get('/api/incidents');
    expect(listRes.status).toBe(401);

    const createRes = await request(app)
      .post('/api/incidents')
      .set('Origin', VALID_ORIGIN)
      .send({
        title: 'Unauth incident',
        description: 'Should fail',
        service: 'auth',
        severity: 'SEV2',
      });
    expect(createRes.status).toBe(401);
  });

  test('creates an incident starting as OPEN with version 1 and reporter populated', async () => {
    const { agent, user } = await createEngineerAgent();
    const res = await createSampleIncident(agent);

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    const incident = res.body.data.incident;
    expect(incident.title).toBe('Payments API returning 500s');
    expect(incident.service).toBe('payments');
    expect(incident.severity).toBe('SEV1');
    expect(incident.status).toBe('OPEN');
    expect(incident.version).toBe(1);
    expect(incident.assignee).toBeNull();
    expect(incident.resolvedAt).toBeNull();
    expect(incident.reportedBy._id).toBe(user._id);
    expect(incident.reportedBy.passwordHash).toBeUndefined();
  });

  test('validates required fields and severity enum (400)', async () => {
    const { agent } = await createEngineerAgent();

    const missingFields = await agent
      .post('/api/incidents')
      .set('Origin', VALID_ORIGIN)
      .send({ title: 'Only title' });
    expect(missingFields.status).toBe(400);
    expect(missingFields.body.success).toBe(false);
    expect(Array.isArray(missingFields.body.errors)).toBe(true);

    const badSeverity = await agent
      .post('/api/incidents')
      .set('Origin', VALID_ORIGIN)
      .send({
        title: 'Bad severity',
        description: 'Testing enum validation',
        service: 'payments',
        severity: 'CRITICAL',
      });
    expect(badSeverity.status).toBe(400);
    expect(badSeverity.body.success).toBe(false);
  });

  test('fetches incident details, rejects invalid ObjectId (400), and returns 404 for unknown ID', async () => {
    const { agent } = await createEngineerAgent();
    const created = await createSampleIncident(agent);
    const id = created.body.data.incident._id;

    const detail = await agent.get(`/api/incidents/${id}`);
    expect(detail.status).toBe(200);
    expect(detail.body.data.incident._id).toBe(id);

    const invalid = await agent.get('/api/incidents/not-a-valid-id');
    expect(invalid.status).toBe(400);

    const missing = await agent.get(`/api/incidents/${new mongoose.Types.ObjectId()}`);
    expect(missing.status).toBe(404);
  });

  test('filters by status, severity, service, assignee (including assignee=me), and search text', async () => {
    const { agent: admin } = await createAdminAgent();
    const { agent: eng1, user: eng1User } = await createEngineerAgent({
      name: 'Alice',
      email: 'alice@example.com',
    });
    const { user: eng2User } = await createEngineerAgent({
      name: 'Bob',
      email: 'bob@example.com',
    });

    const inc1 = (
      await createSampleIncident(eng1, {
        title: 'Stripe webhook timeout',
        description: 'Timeout on checkout webhooks',
        service: 'payments',
        severity: 'SEV1',
      })
    ).body.data.incident;

    const inc2 = (
      await createSampleIncident(eng1, {
        title: 'Login SSO latency spike',
        description: 'OAuth callback slow for EU users',
        service: 'auth',
        severity: 'SEV2',
      })
    ).body.data.incident;

    await createSampleIncident(eng1, {
      title: 'Footer logo misaligned',
      description: 'Minor CSS overlap on mobile',
      service: 'web-ui',
      severity: 'SEV3',
    });

    // Assign inc1 to eng1 and move to INVESTIGATING; assign inc2 to eng2
    await admin
      .patch(`/api/incidents/${inc1._id}/assign`)
      .set('Origin', VALID_ORIGIN)
      .send({ assigneeId: eng1User._id, version: 1 });
    await eng1
      .patch(`/api/incidents/${inc1._id}/status`)
      .set('Origin', VALID_ORIGIN)
      .send({ status: 'INVESTIGATING', version: 2 });
    await admin
      .patch(`/api/incidents/${inc2._id}/assign`)
      .set('Origin', VALID_ORIGIN)
      .send({ assigneeId: eng2User._id, version: 1 });

    // Filter by status
    const byStatus = await eng1.get('/api/incidents?status=INVESTIGATING');
    expect(byStatus.status).toBe(200);
    expect(byStatus.body.data.incidents).toHaveLength(1);
    expect(byStatus.body.data.incidents[0]._id).toBe(inc1._id);

    // Filter by severity + service
    const bySevService = await eng1.get('/api/incidents?severity=SEV2&service=auth');
    expect(bySevService.status).toBe(200);
    expect(bySevService.body.data.incidents).toHaveLength(1);
    expect(bySevService.body.data.incidents[0]._id).toBe(inc2._id);

    // Filter by assignee=me
    const mine = await eng1.get('/api/incidents?assignee=me');
    expect(mine.status).toBe(200);
    expect(mine.body.data.incidents).toHaveLength(1);
    expect(mine.body.data.incidents[0]._id).toBe(inc1._id);

    // Search text
    const searchRes = await eng1.get('/api/incidents?search=webhook');
    expect(searchRes.status).toBe(200);
    expect(searchRes.body.data.incidents).toHaveLength(1);
    expect(searchRes.body.data.incidents[0]._id).toBe(inc1._id);
  });

  test('paginates incidents with sensible defaults and enforces max limit of 50', async () => {
    const { agent } = await createEngineerAgent();

    for (let i = 1; i <= 12; i += 1) {
      await createSampleIncident(agent, {
        title: `Incident #${i}`,
        description: `Description for incident ${i}`,
        service: 'api',
        severity: 'SEV3',
      });
    }

    const page1 = await agent.get('/api/incidents?page=1&limit=5');
    expect(page1.status).toBe(200);
    expect(page1.body.data.incidents).toHaveLength(5);
    expect(page1.body.data.pagination).toEqual({
      page: 1,
      limit: 5,
      total: 12,
      totalPages: 3,
    });

    const page3 = await agent.get('/api/incidents?page=3&limit=5');
    expect(page3.status).toBe(200);
    expect(page3.body.data.incidents).toHaveLength(2);

    const overLimit = await agent.get('/api/incidents?limit=51');
    expect(overLimit.status).toBe(400);
  });
});
