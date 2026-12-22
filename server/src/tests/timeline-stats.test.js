const mongoose = require('mongoose');
const request = require('supertest');
const app = require('../app');
const { Incident } = require('../models/Incident');
const {
  VALID_ORIGIN,
  createAdminAgent,
  createEngineerAgent,
  createSampleIncident,
} = require('./helpers');

describe('Phase 4 — Timeline, Dashboard Aggregation, and Regression Checks', () => {
  test('records assignment, status, comment, resolution, and reopen entries in chronological order and never logs failed mutations', async () => {
    const { agent: admin } = await createAdminAgent();
    const { agent: eng, user: engUser } = await createEngineerAgent();

    const inc = (await createSampleIncident(eng)).body.data.incident;

    // Failed mutation: OPEN -> INVESTIGATING without assignee must NOT create timeline entry
    const failedInvestigate = await admin
      .patch(`/api/incidents/${inc._id}/status`)
      .set('Origin', VALID_ORIGIN)
      .send({ status: 'INVESTIGATING', version: 1 });
    expect(failedInvestigate.status).toBe(400);

    let timeline = await eng.get(`/api/incidents/${inc._id}/updates`);
    expect(timeline.body.data.updates).toHaveLength(0);

    // 1. Assignment
    await admin
      .patch(`/api/incidents/${inc._id}/assign`)
      .set('Origin', VALID_ORIGIN)
      .send({ assigneeId: engUser._id, version: 1 });

    // 2. Status OPEN -> INVESTIGATING
    await eng
      .patch(`/api/incidents/${inc._id}/status`)
      .set('Origin', VALID_ORIGIN)
      .send({ status: 'INVESTIGATING', version: 2 });

    // 3. Comment (no version required)
    const commentRes = await eng
      .post(`/api/incidents/${inc._id}/updates`)
      .set('Origin', VALID_ORIGIN)
      .send({ message: 'Checked logs; database connections spiked at 10:15 UTC.' });
    expect(commentRes.status).toBe(201);
    expect(commentRes.body.data.update.type).toBe('COMMENT');

    // Failed mutation: resolve without fix must NOT create timeline entry
    const failedResolve = await eng
      .patch(`/api/incidents/${inc._id}/status`)
      .set('Origin', VALID_ORIGIN)
      .send({ status: 'RESOLVED', version: 3, rootCause: 'Only root cause' });
    expect(failedResolve.status).toBe(400);

    // 4. Resolution
    await eng
      .patch(`/api/incidents/${inc._id}/status`)
      .set('Origin', VALID_ORIGIN)
      .send({
        status: 'RESOLVED',
        version: 3,
        rootCause: 'DB connection leak',
        fix: 'Patched pool release in payment handler',
      });

    // 5. Reopen
    await admin
      .patch(`/api/incidents/${inc._id}/status`)
      .set('Origin', VALID_ORIGIN)
      .send({
        status: 'INVESTIGATING',
        version: 4,
        reason: 'Intermittent errors still seen in EU region',
      });

    timeline = await eng.get(`/api/incidents/${inc._id}/updates`);
    expect(timeline.status).toBe(200);
    const types = timeline.body.data.updates.map((u) => u.type);
    expect(types).toEqual(['ASSIGNMENT', 'STATUS', 'COMMENT', 'RESOLUTION', 'REOPEN']);

    // Verify chronological ordering
    const timestamps = timeline.body.data.updates.map((u) => new Date(u.createdAt).getTime());
    for (let i = 1; i < timestamps.length; i += 1) {
      expect(timestamps[i]).toBeGreaterThanOrEqual(timestamps[i - 1]);
    }
  });

  test('dashboard /api/stats returns null avgResolutionTimeMs when no incidents are resolved and accurate aggregations when resolved', async () => {
    const { agent: admin } = await createAdminAgent();
    const { agent: eng, user: engUser } = await createEngineerAgent();

    // Empty database state
    const emptyStats = await eng.get('/api/stats');
    expect(emptyStats.status).toBe(200);
    expect(emptyStats.body.data.openCount).toBe(0);
    expect(emptyStats.body.data.investigatingCount).toBe(0);
    expect(emptyStats.body.data.resolvedCount).toBe(0);
    expect(emptyStats.body.data.unresolvedSev1Count).toBe(0);
    expect(emptyStats.body.data.avgResolutionTimeMs).toBeNull();

    // Create 3 incidents across services and severities
    const inc1 = (
      await createSampleIncident(eng, {
        title: 'Payment outage',
        service: 'payments',
        severity: 'SEV1',
      })
    ).body.data.incident;

    const inc2 = (
      await createSampleIncident(eng, {
        title: 'Auth outage',
        service: 'auth',
        severity: 'SEV1',
      })
    ).body.data.incident;

    await createSampleIncident(eng, {
      title: 'Dashboard slow',
      service: 'payments',
      severity: 'SEV3',
    });

    // Move inc2 to INVESTIGATING, keep inc1 OPEN -> still 0 resolved
    await admin
      .patch(`/api/incidents/${inc2._id}/assign`)
      .set('Origin', VALID_ORIGIN)
      .send({ assigneeId: engUser._id, version: 1 });
    await eng
      .patch(`/api/incidents/${inc2._id}/status`)
      .set('Origin', VALID_ORIGIN)
      .send({ status: 'INVESTIGATING', version: 2 });

    const midStats = await eng.get('/api/stats');
    expect(midStats.body.data.openCount).toBe(2);
    expect(midStats.body.data.investigatingCount).toBe(1);
    expect(midStats.body.data.resolvedCount).toBe(0);
    expect(midStats.body.data.unresolvedSev1Count).toBe(2);
    expect(midStats.body.data.avgResolutionTimeMs).toBeNull();

    // Resolve inc2 and verify deterministic resolution duration calculation
    await eng
      .patch(`/api/incidents/${inc2._id}/status`)
      .set('Origin', VALID_ORIGIN)
      .send({
        status: 'RESOLVED',
        version: 3,
        rootCause: 'Expired cert',
        fix: 'Rotated TLS certificate',
      });

    // Set deterministic 60-minute gap for exact assertion (bypass Mongoose immutable createdAt)
    const createdAt = new Date('2026-12-22T08:00:00.000Z');
    const resolvedAt = new Date('2026-12-22T09:00:00.000Z');
    await Incident.collection.updateOne(
      { _id: new mongoose.Types.ObjectId(inc2._id) },
      { $set: { createdAt, resolvedAt } }
    );

    const finalStats = await eng.get('/api/stats');
    expect(finalStats.status).toBe(200);
    const data = finalStats.body.data;
    expect(data.openCount).toBe(2);
    expect(data.investigatingCount).toBe(0);
    expect(data.resolvedCount).toBe(1);
    expect(data.unresolvedSev1Count).toBe(1);
    expect(data.unresolvedSev1Incidents).toHaveLength(1);
    expect(data.unresolvedSev1Incidents[0]._id).toBe(inc1._id);
    expect(data.avgResolutionTimeMs).toBe(3600000);

    const sev1Row = data.bySeverity.find((r) => r.severity === 'SEV1');
    expect(sev1Row).toEqual({
      severity: 'SEV1',
      total: 2,
      open: 1,
      investigating: 0,
      resolved: 1,
    });

    const paymentsRow = data.byService.find((r) => r.service === 'payments');
    expect(paymentsRow).toEqual({
      service: 'payments',
      total: 2,
      open: 2,
      investigating: 0,
      resolved: 0,
    });
  });

  test('regression: handles malformed JSON (400), unknown routes (404), and unauthenticated /api/stats (401)', async () => {
    const { agent } = await createEngineerAgent();

    const malformed = await agent
      .post('/api/incidents')
      .set('Origin', VALID_ORIGIN)
      .set('Content-Type', 'application/json')
      .send('{"title": "broken json"');
    expect(malformed.status).toBe(400);
    expect(malformed.body.success).toBe(false);

    const notFound = await agent.get('/api/does-not-exist');
    expect(notFound.status).toBe(404);
    expect(notFound.body.success).toBe(false);

    const unauthStats = await request(app).get('/api/stats');
    expect(unauthStats.status).toBe(401);
  });
});
