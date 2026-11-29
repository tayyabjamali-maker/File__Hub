const AppError = require('../utils/AppError');
const safeUrl = require('../utils/safeUrl');
const env = require('../configs/env');

function notFound(req, res, next) {
  next(new AppError(`Route not found: ${safeUrl(req.originalUrl)}`, 404));
}

function errorHandler(err, req, res, next) {
  let statusCode = err.statusCode || 500;
  let message = err.message || 'Something went wrong';

  // Duplicate value (for example same email twice)
  if (err.code === 11000) {
    statusCode = 409;
    const field = Object.keys(err.keyValue || {})[0] || 'value';
    message = `This ${field} is already in use`;
  }

  // Mongoose validation error
  if (err.name === 'ValidationError') {
    statusCode = 400;
    message = Object.values(err.errors).map((e) => e.message).join(', ');
  }

  // Wrong id format
  if (err.name === 'CastError') {
    statusCode = 400;
    message = 'Invalid id';
  }

  // Multer: file too big
  if (err.code === 'LIMIT_FILE_SIZE') {
    statusCode = 413;
    message = 'File is too large';
  }

  // Multer: too many files, or the form field name is not "files"
  if (err.code === 'LIMIT_UNEXPECTED_FILE' || err.code === 'LIMIT_FILE_COUNT') {
    statusCode = 400;
    message = 'Send at most 6 files and use the field name "files"';
  }

  // In production, hide details of unexpected errors
  if (statusCode === 500 && env.nodeEnv === 'production' && !err.isOperational) {
    message = 'Something went wrong on the server';
  }

  console.error(`[${statusCode}] ${req.method} ${safeUrl(req.originalUrl)} - ${err.message}`);

  res.status(statusCode).json({ success: false, message });
}

module.exports = { notFound, errorHandler };