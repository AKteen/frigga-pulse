const { z } = require('zod');
const mongoose = require('mongoose');
const { SEVERITIES, INCIDENT_STATUSES } = require('../models/Incident');

const objectIdSchema = z
  .string({ required_error: 'ID is required' })
  .refine((val) => mongoose.Types.ObjectId.isValid(val), 'Invalid ID format');

const createIncidentSchema = z.object({
  title: z
    .string({ required_error: 'Title is required' })
    .trim()
    .min(1, 'Title is required')
    .max(200, 'Title must be at most 200 characters'),
  description: z
    .string({ required_error: 'Description is required' })
    .trim()
    .min(1, 'Description is required')
    .max(5000, 'Description must be at most 5000 characters'),
  service: z
    .string({ required_error: 'Service is required' })
    .trim()
    .min(1, 'Service is required')
    .max(100, 'Service must be at most 100 characters'),
  severity: z.enum(SEVERITIES, {
    errorMap: () => ({ message: `Severity must be one of: ${SEVERITIES.join(', ')}` }),
  }),
});

const listIncidentsQuerySchema = z.object({
  status: z.enum(INCIDENT_STATUSES).optional(),
  severity: z.enum(SEVERITIES).optional(),
  service: z.string().trim().min(1).max(100).optional(),
  assignee: z
    .string()
    .trim()
    .refine(
      (val) => val === 'me' || val === 'unassigned' || mongoose.Types.ObjectId.isValid(val),
      'Assignee filter must be "me", "unassigned", or a valid user ID'
    )
    .optional(),
  search: z.string().trim().max(200).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(10),
});

const assignIncidentSchema = z.object({
  assigneeId: objectIdSchema,
  version: z
    .number({ required_error: 'Version is required' })
    .int('Version must be an integer')
    .min(1, 'Version must be at least 1'),
});

const changeStatusSchema = z.object({
  status: z.enum(INCIDENT_STATUSES, {
    errorMap: () => ({ message: `Status must be one of: ${INCIDENT_STATUSES.join(', ')}` }),
  }),
  version: z
    .number({ required_error: 'Version is required' })
    .int('Version must be an integer')
    .min(1, 'Version must be at least 1'),
  rootCause: z.string().trim().max(5000, 'Root cause must be at most 5000 characters').optional(),
  fix: z.string().trim().max(5000, 'Fix must be at most 5000 characters').optional(),
  reason: z.string().trim().max(2000, 'Reason must be at most 2000 characters').optional(),
});

const addCommentSchema = z.object({
  message: z
    .string({ required_error: 'Comment message is required' })
    .trim()
    .min(1, 'Comment message cannot be empty')
    .max(2000, 'Comment must be at most 2000 characters'),
});

module.exports = {
  objectIdSchema,
  createIncidentSchema,
  listIncidentsQuerySchema,
  assignIncidentSchema,
  changeStatusSchema,
  addCommentSchema,
};
