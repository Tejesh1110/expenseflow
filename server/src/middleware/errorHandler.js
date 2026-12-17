import env from '../config/env.js';

export function notFoundHandler(req, res) {
  res.status(404).json({
    success: false,
    message: `Route not found: ${req.method} ${req.originalUrl}`,
    code: 'ROUTE_NOT_FOUND',
  });
}

export function errorHandler(err, _req, res, _next) {
  let statusCode = err.statusCode || 500;
  let message = err.message || 'An unexpected error occurred';
  let code = err.code || 'INTERNAL_SERVER_ERROR';
  let details = err.details || null;

  // Mongoose invalid ObjectId / type cast error
  if (err.name === 'CastError') {
    statusCode = 400;
    message = `Invalid ${err.path || 'identifier'} format`;
    code = 'INVALID_OBJECT_ID';
  }

  // Mongoose schema validation error
  if (err.name === 'ValidationError') {
    statusCode = 400;
    const errors = Object.values(err.errors || {}).map((e) => ({
      field: e.path,
      message: e.message,
    }));
    message = errors[0]?.message || 'Validation failed';
    code = 'VALIDATION_ERROR';
    details = errors;
  }

  // MongoDB duplicate key error
  if (err.code === 11000) {
    statusCode = 409;
    const duplicateFields = Object.keys(err.keyPattern || {});
    if (duplicateFields.includes('email')) {
      message = 'An account with this email already exists';
    } else if (duplicateFields.includes('month') && duplicateFields.includes('category')) {
      message = 'A budget for this category and month already exists';
    } else if (duplicateFields.includes('nameLower')) {
      message = 'A category with this name and type already exists';
    } else {
      message = 'Duplicate record already exists';
    }
    code = 'DUPLICATE_RESOURCE';
  }

  if (statusCode === 500 && env.nodeEnv === 'production') {
    message = 'Internal server error';
  }

  if (statusCode === 500 && env.nodeEnv !== 'test') {
    console.error('[ServerError]', err.message);
  }

  const response = {
    success: false,
    message,
    code,
  };

  if (details) {
    response.details = details;
  }

  res.status(statusCode).json(response);
}
