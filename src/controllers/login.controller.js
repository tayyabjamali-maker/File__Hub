const bcrypt = require('bcryptjs');
const User = require('../models/user.model');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');
const { createSession } = require('../services/token.service');

const login = asyncHandler(async (req, res) => {
  const { identifier, password } = req.body;
  const value = identifier.toLowerCase();

  const user = await User.findOne({
    $or: [{ email: value }, { username: value }],
  }).select('+passwordHash');

  const passwordIsCorrect = user ? await bcrypt.compare(password, user.passwordHash) : false;

  if (!passwordIsCorrect) {
    throw new AppError('Invalid email/username or password', 401);
  }

  const { accessToken } = await createSession(user, res);

  res.json({
    success: true,
    message: 'Login successful',
    accessToken,
    user,
  });
});

module.exports = login;