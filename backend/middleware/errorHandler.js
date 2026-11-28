/**
 * Custom operational error class carrying an HTTP status code and optional error code/details.
 */
class AppError extends Error {
  constructor(message, statusCode = 500, code = 'INTERNAL_ERROR', details = null) {
    super(message);
    this.name = 'AppError';
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
    this.isOperational = true;
    Error.captureStackTrace(this, this.constructor);
  }
}

/**
 * 404 handler for unknown API routes.
 */
function notFoundHandler(req, res, next) {
  next(new AppError(`API endpoint not found: ${req.method} ${req.originalUrl}`, 404, 'NOT_FOUND'));
}

/**
 * Centralized Express error-handling middleware.
 * Maps Mongoose errors, malformed JSON, rate limits, and AI errors to consistent JSON responses.
 */
function errorHandler(err, req, res, _next) {
  let statusCode = err.statusCode || 500;
  let code = err.code || 'INTERNAL_ERROR';
  let message = err.message || 'An unexpected server error occurred.';
  let details = err.details || null;

  // Handle malformed JSON request body
  if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
    statusCode = 400;
    code = 'INVALID_JSON';
    message = 'Malformed JSON in request body.';
  }

  // Handle invalid MongoDB ObjectId
  if (err.name === 'CastError') {
    statusCode = 400;
    code = 'INVALID_ID';
    message = `Invalid identifier format for field "${err.path}".`;
  }

  // Handle Mongoose validation errors
  if (err.name === 'ValidationError') {
    statusCode = 400;
    code = 'VALIDATION_ERROR';
    message = 'Input validation failed.';
    details = Object.values(err.errors).map((e) => e.message);
  }

  // Handle MongoDB connection errors
  if (err.name === 'MongoServerSelectionError' || err.name === 'MongoNetworkError') {
    statusCode = 503;
    code = 'DATABASE_UNAVAILABLE';
    message = 'Database service is currently unavailable. Please check your MongoDB connection.';
  }

  if (process.env.NODE_ENV !== 'test' && statusCode >= 500) {
    console.error(`[Error ${statusCode}] ${code}: ${message}`, err.stack || '');
  }

  const payload = {
    success: false,
    error: {
      code,
      message,
    },
  };

  if (details) {
    payload.error.details = details;
  }

  res.status(statusCode).json(payload);
}

module.exports = {
  AppError,
  notFoundHandler,
  errorHandler,
};
