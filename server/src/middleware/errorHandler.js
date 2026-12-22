const { ZodError } = require('zod');

class AppError extends Error {
  constructor(statusCode, message, errors = []) {
    super(message);
    this.statusCode = statusCode;
    this.errors = errors;
    this.isOperational = true;
  }
}

function notFoundHandler(_req, _res, next) {
  next(new AppError(404, 'Route not found'));
}

// Logs only structured, non-sensitive fields. Raw driver/Mongoose objects and
// stack traces are withheld in production.
function sanitizeError(err) {
  const safe = {
    name: err && err.name,
    code: err && err.code,
    statusCode: err && err.statusCode,
    message: err && typeof err.message === 'string' ? err.message.slice(0, 500) : undefined,
  };
  if (process.env.NODE_ENV !== 'production' && err && err.stack) {
    safe.stack = err.stack;
  }
  return safe;
}

function errorHandler(err, _req, res, _next) {
  if (err instanceof AppError) {
    return res.status(err.statusCode).json({
      success: false,
      message: err.message,
      errors: err.errors || [],
    });
  }

  if (err instanceof ZodError) {
    const errors = err.issues.map((issue) => ({
      field: issue.path.join('.'),
      message: issue.message,
    }));
    return res.status(400).json({
      success: false,
      message: 'Validation failed',
      errors,
    });
  }

  if (err && err.type === 'entity.parse.failed') {
    return res.status(400).json({
      success: false,
      message: 'Invalid JSON payload',
      errors: [],
    });
  }

  // Generic messages only: do not reflect internal paths or schema field names.
  if (err && err.name === 'CastError') {
    return res.status(400).json({
      success: false,
      message: 'Invalid resource identifier',
      errors: [],
    });
  }

  if (err && err.name === 'ValidationError') {
    const errors = Object.values(err.errors || {}).map((e) => ({
      field: e.path,
      message: e.message,
    }));
    return res.status(400).json({
      success: false,
      message: 'Validation failed',
      errors,
    });
  }

  if (err && err.code === 11000) {
    return res.status(409).json({
      success: false,
      message: 'Resource already exists',
      errors: [],
    });
  }

  if (process.env.NODE_ENV !== 'test') {
    console.error('Unhandled server error:', sanitizeError(err));
  }

  return res.status(500).json({
    success: false,
    message: 'Internal server error',
    errors: [],
  });
}

module.exports = { AppError, notFoundHandler, errorHandler };
