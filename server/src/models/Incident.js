const mongoose = require('mongoose');

const SEVERITIES = ['SEV1', 'SEV2', 'SEV3'];
const INCIDENT_STATUSES = ['OPEN', 'INVESTIGATING', 'RESOLVED'];

const incidentSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'Title is required'],
      trim: true,
      minlength: [1, 'Title cannot be empty'],
      maxlength: [200, 'Title must be at most 200 characters'],
    },
    description: {
      type: String,
      required: [true, 'Description is required'],
      trim: true,
      minlength: [1, 'Description cannot be empty'],
      maxlength: [5000, 'Description must be at most 5000 characters'],
    },
    service: {
      type: String,
      required: [true, 'Service is required'],
      trim: true,
      minlength: [1, 'Service cannot be empty'],
      maxlength: [100, 'Service must be at most 100 characters'],
    },
    severity: {
      type: String,
      enum: SEVERITIES,
      required: [true, 'Severity is required'],
    },
    status: {
      type: String,
      enum: INCIDENT_STATUSES,
      default: 'OPEN',
      required: true,
    },
    reportedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Reporter is required'],
    },
    assignee: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    rootCause: {
      type: String,
      trim: true,
      maxlength: [5000, 'Root cause must be at most 5000 characters'],
      default: null,
    },
    fix: {
      type: String,
      trim: true,
      maxlength: [5000, 'Fix must be at most 5000 characters'],
      default: null,
    },
    resolvedAt: {
      type: Date,
      default: null,
    },
    version: {
      type: Number,
      required: true,
      default: 1,
      min: [1, 'Version must be at least 1'],
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

incidentSchema.index({ status: 1, severity: 1, createdAt: -1 });
incidentSchema.index({ service: 1, status: 1 });
incidentSchema.index({ assignee: 1, status: 1 });
incidentSchema.index({ createdAt: -1 });
incidentSchema.index({ title: 'text', description: 'text', service: 'text' });

const Incident = mongoose.model('Incident', incidentSchema);

module.exports = { Incident, SEVERITIES, INCIDENT_STATUSES };
