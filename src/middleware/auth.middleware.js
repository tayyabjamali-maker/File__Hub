const User = require('../models/user.model');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');
const { verifyAccessToken } = require('../utils/token');

// Allows only logged-in users
const protect = asyncHandler(async (req, res, next) => {
  const header = req.headers.authorization || '';

  if (!header.startsWith('Bearer ')) {
    throw new AppError('Please log in first', 401);
  }

  const token = header.split(' ')[1];
  let decoded;

  try {
    decoded = verifyAccessToken(token);
  } catch (error) {
    if (error.name === 'TokenExpiredError') {
      throw new AppError('Access token expired', 401);
    }
    throw new AppError('Invalid token', 401);
  }

  const user = await User.findById(decoded.id);
  if (!user) {
    throw new AppError('User no longer exists', 401);
  }

  req.user = user;
  next();
});

// Knows the user IF a valid token is sent. Visitors without a token can continue.
const optionalAuth = asyncHandler(async (req, res, next) => {
  const header = req.headers.authorization || '';

  if (!header.startsWith('Bearer ')) {
    return next();
  }

  let decoded;

  try {
    decoded = verifyAccessToken(header.split(' ')[1]);
  } catch (error) {
    return next();
  }

  const user = await User.findById(decoded.id);
  if (user) {
    req.user = user;
  }

  next();
});

// Allows only certain roles, for example restrictTo('admin')
function restrictTo(...roles) {
  return (req, res, next) => {
    if (!roles.includes(req.user.role)) {
      return next(new AppError('You do not have permission to do this', 403));
    }
    next();
  };
}

module.exports = { protect, optionalAuth, restrictTo };