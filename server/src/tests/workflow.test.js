const mongoose = require('mongoose');
const { Incident } = require('../models/Incident');
const { IncidentUpdate } = require('../models/IncidentUpdate');
const {
  VALID_ORIGIN,
  createAdminAgent,
  createEngineerAgent,
  createSampleIncident,
} = require('./helpers');

describe('Phase 3 — Permissions, Workflow Rules, Optimistic Concurrency, and Transactions', () => {
  test('only admins can assign/reassign; engineers get 403; only engineers can be assignees', async () => {
    const { agent: admin, user: adminUser } = await createAdminAgent();
    const { agent: eng1, user: eng1User } = await createEngineerAgent({
      name: 'Eng One',
      email: 'eng1@example.com',
    });
    const { user: eng2User } = await createEngineerAgent({
      name: 'Eng Two',
      email: 'eng2@example.com',
    });

    const inc = (await createSampleIncident(eng1)).body.data.incident;

    // Engineer cannot assign
    const engAttempt = await eng1
      .patch(`/api/incidents/${inc._id}/assign`)
      .set('Origin', VALID_ORIGIN)
      .send({ assigneeId: eng1User._id, version: 1 });
    expect(engAttempt.status).toBe(403);

    // Admin cannot assign to an admin user
    const assignAdmin = await admin
      .patch(`/api/incidents/${inc._id}/assign`)
      .set('Origin', VALID_ORIGIN)
      .send({ assigneeId: adminUser._id, version: 1 });
    expect(assignAdmin.status).toBe(400);

    // Admin assigns eng1
    const firstAssign = await admin
      .patch(`/api/incidents/${inc._id}/assign`)
      .set('Origin', VALID_ORIGIN)
      .send({ assigneeId: eng1User._id, version: 1 });
    expect(firstAssign.status).toBe(200);
    expect(firstAssign.body.data.incident.assignee._id).toBe(eng1User._id);
    expect(firstAssign.body.data.incident.version).toBe(2);

    // Admin reassigns to eng2
    const reassign = await admin
      .patch(`/api/incidents/${inc._id}/assign`)
      .set('Origin', VALID_ORIGIN)
      .send({ assigneeId: eng2User._id, version: 2 });
    expect(reassign.status).toBe(200);
    expect(reassign.body.data.incident.assignee._id).toBe(eng2User._id);
    expect(reassign.body.data.incident.version).toBe(3);
  });

  test('enforces workflow rules: assignee required, non-assignee 403, rootCause+fix required, reopen with reason clears fields', async () => {
    const { agent: admin } = await createAdminAgent();
    const { agent: eng1, user: eng1User } = await createEngineerAgent({
      name: 'Assignee Eng',
      email: 'assignee@example.com',
    });
    const { agent: eng2 } = await createEngineerAgent({
      name: 'Other Eng',
      email: 'other@example.com',
    });

    const inc = (await createSampleIncident(eng1)).body.data.incident;

    // Cannot move OPEN -> INVESTIGATING without assignee
    const noAssignee = await admin
      .patch(`/api/incidents/${inc._id}/status`)
      .set('Origin', VALID_ORIGIN)
      .send({ status: 'INVESTIGATING', version: 1 });
    expect(noAssignee.status).toBe(400);

    // Cannot bypass workflow OPEN -> RESOLVED
    const bypass = await admin
      .patch(`/api/incidents/${inc._id}/status`)
      .set('Origin', VALID_ORIGIN)
      .send({
        status: 'RESOLVED',
        version: 1,
        rootCause: 'x',
        fix: 'y',
      });
    expect(bypass.status).toBe(400);

    // Assign eng1 (version 1 -> 2)
    await admin
      .patch(`/api/incidents/${inc._id}/assign`)
      .set('Origin', VALID_ORIGIN)
      .send({ assigneeId: eng1User._id, version: 1 });

    // Non-assignee engineer cannot change status (403)
    const nonAssigneeAttempt = await eng2
      .patch(`/api/incidents/${inc._id}/status`)
      .set('Origin', VALID_ORIGIN)
      .send({ status: 'INVESTIGATING', version: 2 });
    expect(nonAssigneeAttempt.status).toBe(403);

    // Assignee moves OPEN -> INVESTIGATING (version 2 -> 3)
    const investigate = await eng1
      .patch(`/api/incidents/${inc._id}/status`)
      .set('Origin', VALID_ORIGIN)
      .send({ status: 'INVESTIGATING', version: 2 });
    expect(investigate.status).toBe(200);
    expect(investigate.body.data.incident.status).toBe('INVESTIGATING');
    expect(investigate.body.data.incident.version).toBe(3);

    // Cannot move INVESTIGATING -> OPEN
    const backwards = await eng1
      .patch(`/api/incidents/${inc._id}/status`)
      .set('Origin', VALID_ORIGIN)
      .send({ status: 'OPEN', version: 3 });
    expect(backwards.status).toBe(400);

    // Cannot resolve without rootCause and fix
    const missingFix = await eng1
      .patch(`/api/incidents/${inc._id}/status`)
      .set('Origin', VALID_ORIGIN)
      .send({ status: 'RESOLVED', version: 3, rootCause: 'Bad config' });
    expect(missingFix.status).toBe(400);

    // Valid resolution (version 3 -> 4)
    const resolved = await eng1
      .patch(`/api/incidents/${inc._id}/status`)
      .set('Origin', VALID_ORIGIN)
      .send({
        status: 'RESOLVED',
        version: 3,
        rootCause: 'Connection pool exhausted after deploy v42',
        fix: 'Rolled back pool size change and added connection timeout',
      });
    expect(resolved.status).toBe(200);
    expect(resolved.body.data.incident.status).toBe('RESOLVED');
    expect(resolved.body.data.incident.rootCause).toBe('Connection pool exhausted after deploy v42');
    expect(resolved.body.data.incident.fix).toBe(
      'Rolled back pool size change and added connection timeout'
    );
    expect(resolved.body.data.incident.resolvedAt).toBeTruthy();
    expect(resolved.body.data.incident.version).toBe(4);

    // Resolved incident cannot be reassigned before reopening
    const reassignResolved = await admin
      .patch(`/api/incidents/${inc._id}/assign`)
      .set('Origin', VALID_ORIGIN)
      .send({ assigneeId: eng1User._id, version: 4 });
    expect(reassignResolved.status).toBe(400);

    // Reopen requires reason
    const reopenNoReason = await eng1
      .patch(`/api/incidents/${inc._id}/status`)
      .set('Origin', VALID_ORIGIN)
      .send({ status: 'INVESTIGATING', version: 4 });
    expect(reopenNoReason.status).toBe(400);

    // Valid reopen clears resolvedAt, rootCause, fix and records old values in timeline (version 4 -> 5)
    const reopened = await eng1
      .patch(`/api/incidents/${inc._id}/status`)
      .set('Origin', VALID_ORIGIN)
      .send({
        status: 'INVESTIGATING',
        version: 4,
        reason: '500 errors returned under peak traffic',
      });
    expect(reopened.status).toBe(200);
    expect(reopened.body.data.incident.status).toBe('INVESTIGATING');
    expect(reopened.body.data.incident.rootCause).toBeNull();
    expect(reopened.body.data.incident.fix).toBeNull();
    expect(reopened.body.data.incident.resolvedAt).toBeNull();
    expect(reopened.body.data.incident.version).toBe(5);

    const timelineRes = await eng1.get(`/api/incidents/${inc._id}/updates`);
    const reopenEntry = timelineRes.body.data.updates.find((u) => u.type === 'REOPEN');
    expect(reopenEntry).toBeDefined();
    expect(reopenEntry.message).toBe('500 errors returned under peak traffic');
    expect(reopenEntry.previousValue.rootCause).toBe('Connection pool exhausted after deploy v42');
    expect(reopenEntry.previousValue.fix).toBe(
      'Rolled back pool size change and added connection timeout'
    );
    expect(reopenEntry.previousValue.resolvedAt).toBeTruthy();
  });

  test('returns 404 for missing incident and 409 for stale version', async () => {
    const { agent: admin } = await createAdminAgent();
    const { agent: eng, user: engUser } = await createEngineerAgent();
    const inc = (await createSampleIncident(eng)).body.data.incident;

    const missingAssign = await admin
      .patch(`/api/incidents/${new mongoose.Types.ObjectId()}/assign`)
      .set('Origin', VALID_ORIGIN)
      .send({ assigneeId: engUser._id, version: 1 });
    expect(missingAssign.status).toBe(404);

    const missingStatus = await admin
      .patch(`/api/incidents/${new mongoose.Types.ObjectId()}/status`)
      .set('Origin', VALID_ORIGIN)
      .send({ status: 'INVESTIGATING', version: 1 });
    expect(missingStatus.status).toBe(404);

    // Bump version from 1 -> 2
    await admin
      .patch(`/api/incidents/${inc._id}/assign`)
      .set('Origin', VALID_ORIGIN)
      .send({ assigneeId: engUser._id, version: 1 });

    // Stale version 1 -> 409
    const staleStatus = await eng
      .patch(`/api/incidents/${inc._id}/status`)
      .set('Origin', VALID_ORIGIN)
      .send({ status: 'INVESTIGATING', version: 1 });
    expect(staleStatus.status).toBe(409);
  });

  test('concurrent valid updates (both winner orders + simultaneous race): strictly one succeeds and one gets 409', async () => {
    const { agent: admin } = await createAdminAgent();
    const { agent: eng1, user: eng1User } = await createEngineerAgent({
      name: 'Eng A',
      email: 'enga@example.com',
    });
    const { user: eng2User } = await createEngineerAgent({
      name: 'Eng B',
      email: 'engb@example.com',
    });

    // Winner Order 1: reassignment wins first, then status change with same version 2 gets 409
    const incA = (await createSampleIncident(eng1)).body.data.incident;
    await admin
      .patch(`/api/incidents/${incA._id}/assign`)
      .set('Origin', VALID_ORIGIN)
      .send({ assigneeId: eng1User._id, version: 1 });

    const reassignWins = await admin
      .patch(`/api/incidents/${incA._id}/assign`)
      .set('Origin', VALID_ORIGIN)
      .send({ assigneeId: eng2User._id, version: 2 });
    const statusLoses = await admin
      .patch(`/api/incidents/${incA._id}/status`)
      .set('Origin', VALID_ORIGIN)
      .send({ status: 'INVESTIGATING', version: 2 });
    expect(reassignWins.status).toBe(200);
    expect(statusLoses.status).toBe(409);

    // Winner Order 2: status change wins first, then reassignment with same version 2 gets 409
    const incB = (await createSampleIncident(eng1)).body.data.incident;
    await admin
      .patch(`/api/incidents/${incB._id}/assign`)
      .set('Origin', VALID_ORIGIN)
      .send({ assigneeId: eng1User._id, version: 1 });

    const statusWins = await admin
      .patch(`/api/incidents/${incB._id}/status`)
      .set('Origin', VALID_ORIGIN)
      .send({ status: 'INVESTIGATING', version: 2 });
    const reassignLoses = await admin
      .patch(`/api/incidents/${incB._id}/assign`)
      .set('Origin', VALID_ORIGIN)
      .send({ assigneeId: eng2User._id, version: 2 });
    expect(statusWins.status).toBe(200);
    expect(reassignLoses.status).toBe(409);

    // True concurrent race via Promise.all on the exact same version 2
    const incC = (await createSampleIncident(eng1)).body.data.incident;
    await admin
      .patch(`/api/incidents/${incC._id}/assign`)
      .set('Origin', VALID_ORIGIN)
      .send({ assigneeId: eng1User._id, version: 1 });

    const [res1, res2] = await Promise.all([
      admin
        .patch(`/api/incidents/${incC._id}/assign`)
        .set('Origin', VALID_ORIGIN)
        .send({ assigneeId: eng2User._id, version: 2 }),
      admin
        .patch(`/api/incidents/${incC._id}/status`)
        .set('Origin', VALID_ORIGIN)
        .send({ status: 'INVESTIGATING', version: 2 }),
    ]);

    const statuses = [res1.status, res2.status].sort((a, b) => a - b);
    expect(statuses).toEqual([200, 409]);

    const finalDoc = await Incident.findById(incC._id);
    expect(finalDoc.version).toBe(3);

    // Initial assign (1) + exactly 1 winner (1) = 2 timeline updates total
    const updates = await IncidentUpdate.find({ incidentId: incC._id });
    expect(updates).toHaveLength(2);
  });

  test('rolls back incident mutation when timeline write fails inside transaction', async () => {
    const { agent: admin } = await createAdminAgent();
    const { agent: eng, user: engUser } = await createEngineerAgent();
    const inc = (await createSampleIncident(eng)).body.data.incident;

    const createSpy = jest
      .spyOn(IncidentUpdate, 'create')
      .mockRejectedValueOnce(new Error('Simulated timeline write failure'));

    try {
      const res = await admin
        .patch(`/api/incidents/${inc._id}/assign`)
        .set('Origin', VALID_ORIGIN)
        .send({ assigneeId: engUser._id, version: 1 });

      expect(res.status).toBe(500);
    } finally {
      createSpy.mockRestore();
    }

    const dbIncident = await Incident.findById(inc._id);
    expect(dbIncident.assignee).toBeNull();
    expect(dbIncident.version).toBe(1);

    const updates = await IncidentUpdate.find({ incidentId: inc._id });
    expect(updates).toHaveLength(0);
  });
});
