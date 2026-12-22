const mongoose = require('mongoose');

const UPDATE_TYPES = ['COMMENT', 'STATUS', 'ASSIGNMENT', 'RESOLUTION', 'REOPEN'];

const incidentUpdateSchema = new mongoose.Schema(
  {
    incidentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Incident',
      required: [true, 'Incident ID is required'],
      immutable: true,
    },
    authorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Author ID is required'],
      immutable: true,
    },
    type: {
      type: String,
      enum: UPDATE_TYPES,
      required: [true, 'Update type is required'],
      immutable: true,
    },
    message: {
      type: String,
      required: [true, 'Message is required'],
      trim: true,
      minlength: [1, 'Message cannot be empty'],
      maxlength: [2000, 'Message must be at most 2000 characters'],
      immutable: true,
    },
    previousValue: {
      type: mongoose.Schema.Types.Mixed,
      default: null,
      immutable: true,
    },
    newValue: {
      type: mongoose.Schema.Types.Mixed,
      default: null,
      immutable: true,
    },
    createdAt: {
      type: Date,
      default: Date.now,
      immutable: true,
    },
  },
  {
    versionKey: false,
  }
);

incidentUpdateSchema.index({ incidentId: 1, createdAt: 1 });

const IncidentUpdate = mongoose.model('IncidentUpdate', incidentUpdateSchema);

module.exports = { IncidentUpdate, UPDATE_TYPES };
