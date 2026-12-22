const { Incident, SEVERITIES } = require('../models/Incident');

const USER_PUBLIC_FIELDS = 'name email role';

async function getDashboardStats() {
  const [
    statusCounts,
    severityAgg,
    serviceAgg,
    resolutionAgg,
    unresolvedSev1Incidents,
  ] = await Promise.all([
    Incident.aggregate([
      { $group: { _id: '$status', count: { $sum: 1 } } },
    ]),
    Incident.aggregate([
      {
        $group: {
          _id: '$severity',
          total: { $sum: 1 },
          open: { $sum: { $cond: [{ $eq: ['$status', 'OPEN'] }, 1, 0] } },
          investigating: { $sum: { $cond: [{ $eq: ['$status', 'INVESTIGATING'] }, 1, 0] } },
          resolved: { $sum: { $cond: [{ $eq: ['$status', 'RESOLVED'] }, 1, 0] } },
        },
      },
    ]),
    Incident.aggregate([
      {
        $group: {
          _id: '$service',
          total: { $sum: 1 },
          open: { $sum: { $cond: [{ $eq: ['$status', 'OPEN'] }, 1, 0] } },
          investigating: { $sum: { $cond: [{ $eq: ['$status', 'INVESTIGATING'] }, 1, 0] } },
          resolved: { $sum: { $cond: [{ $eq: ['$status', 'RESOLVED'] }, 1, 0] } },
        },
      },
      { $sort: { total: -1, _id: 1 } },
    ]),
    Incident.aggregate([
      { $match: { status: 'RESOLVED', resolvedAt: { $ne: null } } },
      {
        $project: {
          durationMs: { $subtract: ['$resolvedAt', '$createdAt'] },
        },
      },
      {
        $group: {
          _id: null,
          avgResolutionTimeMs: { $avg: '$durationMs' },
        },
      },
    ]),
    Incident.find({ severity: 'SEV1', status: { $ne: 'RESOLVED' } })
      .sort({ createdAt: -1 })
      .populate('reportedBy', USER_PUBLIC_FIELDS)
      .populate('assignee', USER_PUBLIC_FIELDS),
  ]);

  const statusMap = { OPEN: 0, INVESTIGATING: 0, RESOLVED: 0 };
  for (const row of statusCounts) {
    if (Object.prototype.hasOwnProperty.call(statusMap, row._id)) {
      statusMap[row._id] = row.count;
    }
  }

  const severityMap = new Map(severityAgg.map((row) => [row._id, row]));
  const bySeverity = SEVERITIES.map((sev) => {
    const row = severityMap.get(sev);
    return {
      severity: sev,
      total: row ? row.total : 0,
      open: row ? row.open : 0,
      investigating: row ? row.investigating : 0,
      resolved: row ? row.resolved : 0,
    };
  });

  const byService = serviceAgg.map((row) => ({
    service: row._id,
    total: row.total,
    open: row.open,
    investigating: row.investigating,
    resolved: row.resolved,
  }));

  const rawAvg =
    resolutionAgg.length > 0 && typeof resolutionAgg[0].avgResolutionTimeMs === 'number'
      ? Math.max(0, Math.round(resolutionAgg[0].avgResolutionTimeMs))
      : null;

  return {
    openCount: statusMap.OPEN,
    investigatingCount: statusMap.INVESTIGATING,
    resolvedCount: statusMap.RESOLVED,
    totalCount: statusMap.OPEN + statusMap.INVESTIGATING + statusMap.RESOLVED,
    unresolvedSev1Count: unresolvedSev1Incidents.length,
    avgResolutionTimeMs: rawAvg,
    bySeverity,
    byService,
    unresolvedSev1Incidents: unresolvedSev1Incidents.map((doc) => doc.toJSON()),
  };
}

module.exports = { getDashboardStats };
