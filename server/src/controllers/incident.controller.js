const {
  createIncidentSchema,
  listIncidentsQuerySchema,
  assignIncidentSchema,
  changeStatusSchema,
  addCommentSchema,
} = require('../validators/incident.validator');
const {
  createIncident,
  listIncidents,
  getIncidentById,
  assignIncident,
  changeIncidentStatus,
  getIncidentTimeline,
  addIncidentComment,
} = require('../services/incident.service');

async function create(req, res, next) {
  try {
    const parsed = createIncidentSchema.parse(req.body);
    const incident = await createIncident(parsed, req.user);
    return res.status(201).json({
      success: true,
      message: 'Incident created',
      data: { incident },
    });
  } catch (err) {
    return next(err);
  }
}

async function list(req, res, next) {
  try {
    const rawQuery = {};
    for (const key of ['status', 'severity', 'service', 'assignee', 'search', 'page', 'limit']) {
      if (req.query[key] !== undefined && req.query[key] !== '') {
        rawQuery[key] = req.query[key];
      }
    }
    const parsed = listIncidentsQuerySchema.parse(rawQuery);
    const result = await listIncidents(parsed, req.user);
    return res.status(200).json({
      success: true,
      message: 'Incidents fetched',
      data: result,
    });
  } catch (err) {
    return next(err);
  }
}

async function getById(req, res, next) {
  try {
    const incident = await getIncidentById(req.params.id);
    return res.status(200).json({
      success: true,
      message: 'Incident fetched',
      data: { incident },
    });
  } catch (err) {
    return next(err);
  }
}

async function assign(req, res, next) {
  try {
    const parsed = assignIncidentSchema.parse(req.body);
    const incident = await assignIncident(req.params.id, parsed, req.user);
    return res.status(200).json({
      success: true,
      message: 'Incident assigned',
      data: { incident },
    });
  } catch (err) {
    return next(err);
  }
}

async function updateStatus(req, res, next) {
  try {
    const parsed = changeStatusSchema.parse(req.body);
    const incident = await changeIncidentStatus(req.params.id, parsed, req.user);
    return res.status(200).json({
      success: true,
      message: 'Incident status updated',
      data: { incident },
    });
  } catch (err) {
    return next(err);
  }
}

async function getUpdates(req, res, next) {
  try {
    const updates = await getIncidentTimeline(req.params.id);
    return res.status(200).json({
      success: true,
      message: 'Incident timeline fetched',
      data: { updates },
    });
  } catch (err) {
    return next(err);
  }
}

async function addComment(req, res, next) {
  try {
    const parsed = addCommentSchema.parse(req.body);
    const update = await addIncidentComment(req.params.id, parsed, req.user);
    return res.status(201).json({
      success: true,
      message: 'Comment added',
      data: { update },
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  create,
  list,
  getById,
  assign,
  updateStatus,
  getUpdates,
  addComment,
};
