const bcrypt = require('bcryptjs');
const User = require('../models/user.model');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');

const register = asyncHandler(async (req, res) => {
  const { username, email, password } = req.body;

  const existingUser = await User.findOne({
    $or: [{ username: username.toLowerCase() }, { email: email.toLowerCase() }],
  });

  if (existingUser) {
    throw new AppError('Username or email is already in use', 409);
  }

  const passwordHash = await bcrypt.hash(password, 12);

  // Role is never taken from the request. It is always "user" by default.
  const user = await User.create({ username, email, passwordHash });

  res.status(201).json({
    success: true,
    message: 'Account created. Please log in.',
    user,
  });
});

module.exports = register;