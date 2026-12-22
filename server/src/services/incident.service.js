const mongoose = require('mongoose');
const { Incident } = require('../models/Incident');
const { IncidentUpdate } = require('../models/IncidentUpdate');
const { User } = require('../models/User');
const { AppError } = require('../middleware/errorHandler');

const USER_PUBLIC_FIELDS = 'name email role';

function assertValidObjectId(id, label = 'ID') {
  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw new AppError(400, `Invalid ${label} format`);
  }
}

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function isWriteConflictError(err) {
  return Boolean(
    err &&
      (err.code === 112 ||
        err.codeName === 'WriteConflict' ||
        (Array.isArray(err.errorLabels) && err.errorLabels.includes('TransientTransactionError')))
  );
}

/**
 * Runs a transactional mutation with automatic retry on transient MongoDB WriteConflict.
 * If a concurrent transaction commits first and bumps `version`, the retry reads the
 * updated document and deterministically raises 409 Conflict instead of a 500 error.
 */
async function runInTransaction(work) {
  const maxAttempts = 5;
  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    const session = await mongoose.startSession();
    try {
      let result;
      await session.withTransaction(async () => {
        result = await work(session);
      });
      return result;
    } catch (err) {
      if (isWriteConflictError(err) && attempt < maxAttempts) {
        continue;
      }
      if (isWriteConflictError(err)) {
        throw new AppError(409, 'Incident was modified concurrently; please refresh and retry');
      }
      throw err;
    } finally {
      await session.endSession();
    }
  }
  throw new AppError(409, 'Incident was modified concurrently; please refresh and retry');
}

async function createIncident({ title, description, service, severity }, actor) {
  const incident = await Incident.create({
    title,
    description,
    service,
    severity,
    status: 'OPEN',
    reportedBy: actor._id,
    assignee: null,
    rootCause: null,
    fix: null,
    resolvedAt: null,
    version: 1,
  });

  await incident.populate([
    { path: 'reportedBy', select: USER_PUBLIC_FIELDS },
    { path: 'assignee', select: USER_PUBLIC_FIELDS },
  ]);

  return incident.toJSON();
}

async function listIncidents(query, actor) {
  const filter = {};

  if (query.status) {
    filter.status = query.status;
  }
  if (query.severity) {
    filter.severity = query.severity;
  }
  if (query.service) {
    filter.service = { $regex: new RegExp(`^${escapeRegex(query.service)}$`, 'i') };
  }
  if (query.assignee) {
    if (query.assignee === 'me') {
      filter.assignee = actor._id;
    } else if (query.assignee === 'unassigned') {
      filter.assignee = null;
    } else {
      filter.assignee = new mongoose.Types.ObjectId(query.assignee);
    }
  }
  if (query.search && query.search.trim().length > 0) {
    const regex = new RegExp(escapeRegex(query.search.trim()), 'i');
    filter.$or = [{ title: regex }, { description: regex }, { service: regex }];
  }

  const page = query.page || 1;
  const limit = Math.min(query.limit || 10, 50);
  const skip = (page - 1) * limit;

  const [incidents, total] = await Promise.all([
    Incident.find(filter)
      .sort({ createdAt: -1, _id: -1 })
      .skip(skip)
      .limit(limit)
      .populate('reportedBy', USER_PUBLIC_FIELDS)
      .populate('assignee', USER_PUBLIC_FIELDS),
    Incident.countDocuments(filter),
  ]);

  return {
    incidents: incidents.map((doc) => doc.toJSON()),
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit) || 1,
    },
  };
}

async function getIncidentById(incidentId) {
  assertValidObjectId(incidentId, 'incident ID');

  const incident = await Incident.findById(incidentId)
    .populate('reportedBy', USER_PUBLIC_FIELDS)
    .populate('assignee', USER_PUBLIC_FIELDS);

  if (!incident) {
    throw new AppError(404, 'Incident not found');
  }

  return incident.toJSON();
}

async function assignIncident(incidentId, { assigneeId, version }, actor) {
  assertValidObjectId(incidentId, 'incident ID');
  assertValidObjectId(assigneeId, 'assignee ID');

  if (actor.role !== 'admin') {
    throw new AppError(403, 'Forbidden: only admins can assign or reassign incidents');
  }

  const targetAssignee = await User.findById(assigneeId);
  if (!targetAssignee) {
    throw new AppError(400, 'Assignee user does not exist');
  }
  if (targetAssignee.role !== 'engineer') {
    throw new AppError(400, 'Only users with role "engineer" can be assigned to incidents');
  }

  const updatedId = await runInTransaction(async (session) => {
    const existing = await Incident.findById(incidentId)
      .populate('assignee', USER_PUBLIC_FIELDS)
      .session(session);

    if (!existing) {
      throw new AppError(404, 'Incident not found');
    }

    if (existing.version !== version) {
      throw new AppError(
        409,
        'Incident has been modified by another request. Refresh and try again.'
      );
    }

    if (existing.status === 'RESOLVED') {
      throw new AppError(400, 'Resolved incidents must be reopened before reassignment');
    }

    const updated = await Incident.findOneAndUpdate(
      { _id: incidentId, version },
      {
        $set: { assignee: targetAssignee._id },
        $inc: { version: 1 },
      },
      { new: true, runValidators: true, session }
    );

    if (!updated) {
      const stillExists = await Incident.exists({ _id: incidentId }).session(session);
      if (!stillExists) {
        throw new AppError(404, 'Incident not found');
      }
      throw new AppError(
        409,
        'Incident has been modified by another request. Refresh and try again.'
      );
    }

    const prevAssignee = existing.assignee
      ? {
          id: existing.assignee._id.toString(),
          name: existing.assignee.name,
          email: existing.assignee.email,
        }
      : null;

    const nextAssignee = {
      id: targetAssignee._id.toString(),
      name: targetAssignee.name,
      email: targetAssignee.email,
    };

    const message = prevAssignee
      ? `Reassigned from ${prevAssignee.name} to ${nextAssignee.name}`
      : `Assigned to ${nextAssignee.name}`;

    await IncidentUpdate.create(
      [
        {
          incidentId: updated._id,
          authorId: actor._id,
          type: 'ASSIGNMENT',
          message,
          previousValue: prevAssignee,
          newValue: nextAssignee,
        },
      ],
      { session }
    );

    return updated._id;
  });

  return getIncidentById(updatedId);
}

async function changeIncidentStatus(incidentId, { status, version, rootCause, fix, reason }, actor) {
  assertValidObjectId(incidentId, 'incident ID');

  const updatedId = await runInTransaction(async (session) => {
    const existing = await Incident.findById(incidentId).session(session);

    if (!existing) {
      throw new AppError(404, 'Incident not found');
    }

    const isAdmin = actor.role === 'admin';
    const isAssignee = Boolean(existing.assignee && existing.assignee.equals(actor._id));
    if (!isAdmin && !isAssignee) {
      throw new AppError(
        403,
        'Forbidden: only an admin or the assigned engineer can change incident status'
      );
    }

    if (existing.version !== version) {
      throw new AppError(
        409,
        'Incident has been modified by another request. Refresh and try again.'
      );
    }

    const currentStatus = existing.status;
    let updateFields = {};
    let timelineEntry = null;

    if (currentStatus === 'OPEN' && status === 'INVESTIGATING') {
      if (!existing.assignee) {
        throw new AppError(400, 'An assignee is required before moving to INVESTIGATING');
      }
      updateFields = { status: 'INVESTIGATING' };
      timelineEntry = {
        incidentId: existing._id,
        authorId: actor._id,
        type: 'STATUS',
        message: 'Status changed from OPEN to INVESTIGATING',
        previousValue: { status: 'OPEN' },
        newValue: { status: 'INVESTIGATING' },
      };
    } else if (currentStatus === 'INVESTIGATING' && status === 'RESOLVED') {
      const cleanRootCause = (rootCause || '').trim();
      const cleanFix = (fix || '').trim();
      if (!cleanRootCause || !cleanFix) {
        throw new AppError(400, 'Both root cause and fix are required to resolve an incident');
      }
      const resolvedAt = new Date();
      updateFields = {
        status: 'RESOLVED',
        rootCause: cleanRootCause,
        fix: cleanFix,
        resolvedAt,
      };
      timelineEntry = {
        incidentId: existing._id,
        authorId: actor._id,
        type: 'RESOLUTION',
        message: 'Incident marked as RESOLVED',
        previousValue: { status: 'INVESTIGATING' },
        newValue: {
          status: 'RESOLVED',
          rootCause: cleanRootCause,
          fix: cleanFix,
          resolvedAt,
        },
      };
    } else if (currentStatus === 'RESOLVED' && status === 'INVESTIGATING') {
      const cleanReason = (reason || '').trim();
      if (!cleanReason) {
        throw new AppError(400, 'A reason is required to reopen a resolved incident');
      }
      const previousResolution = {
        status: 'RESOLVED',
        rootCause: existing.rootCause,
        fix: existing.fix,
        resolvedAt: existing.resolvedAt,
      };
      updateFields = {
        status: 'INVESTIGATING',
        rootCause: null,
        fix: null,
        resolvedAt: null,
      };
      timelineEntry = {
        incidentId: existing._id,
        authorId: actor._id,
        type: 'REOPEN',
        message: cleanReason,
        previousValue: previousResolution,
        newValue: {
          status: 'INVESTIGATING',
          reason: cleanReason,
        },
      };
    } else {
      throw new AppError(
        400,
        `Invalid status transition from ${currentStatus} to ${status}`
      );
    }

    const updated = await Incident.findOneAndUpdate(
      { _id: incidentId, version },
      {
        $set: updateFields,
        $inc: { version: 1 },
      },
      { new: true, runValidators: true, session }
    );

    if (!updated) {
      const stillExists = await Incident.exists({ _id: incidentId }).session(session);
      if (!stillExists) {
        throw new AppError(404, 'Incident not found');
      }
      throw new AppError(
        409,
        'Incident has been modified by another request. Refresh and try again.'
      );
    }

    await IncidentUpdate.create([timelineEntry], { session });

    return updated._id;
  });

  return getIncidentById(updatedId);
}

async function getIncidentTimeline(incidentId) {
  assertValidObjectId(incidentId, 'incident ID');

  const exists = await Incident.exists({ _id: incidentId });
  if (!exists) {
    throw new AppError(404, 'Incident not found');
  }

  const updates = await IncidentUpdate.find({ incidentId })
    .sort({ createdAt: 1, _id: 1 })
    .populate('authorId', USER_PUBLIC_FIELDS);

  return updates.map((doc) => doc.toJSON());
}

async function addIncidentComment(incidentId, { message }, actor) {
  assertValidObjectId(incidentId, 'incident ID');

  const exists = await Incident.exists({ _id: incidentId });
  if (!exists) {
    throw new AppError(404, 'Incident not found');
  }

  const update = await IncidentUpdate.create({
    incidentId,
    authorId: actor._id,
    type: 'COMMENT',
    message: message.trim(),
    previousValue: null,
    newValue: null,
  });

  await update.populate('authorId', USER_PUBLIC_FIELDS);
  return update.toJSON();
}

module.exports = {
  createIncident,
  listIncidents,
  getIncidentById,
  assignIncident,
  changeIncidentStatus,
  getIncidentTimeline,
  addIncidentComment,
};
