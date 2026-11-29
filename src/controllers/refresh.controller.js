const RefreshToken = require('../models/refreshToken.model');
const User = require('../models/user.model');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');
const { hashToken } = require('../utils/token');
const { createSession, clearRefreshCookie } = require('../services/token.service');

const refresh = asyncHandler(async (req, res) => {
  const token = req.cookies.refreshToken;

  if (!token) {
    throw new AppError('Refresh token missing', 401);
  }

  const tokenHash = hashToken(token);

  // Find a valid token and cancel it in one step (so it can be used only once)
  const oldRecord = await RefreshToken.findOneAndUpdate(
    { tokenHash, revokedAt: null, expiresAt: { $gt: new Date() } },
    { revokedAt: new Date() }
  );

  if (!oldRecord) {
    // Maybe an old token was used again. That is a warning sign.
    const usedRecord = await RefreshToken.findOne({ tokenHash });

    if (usedRecord && usedRecord.replacedByHash) {
      await RefreshToken.updateMany(
        { user: usedRecord.user, revokedAt: null },
        { revokedAt: new Date() }
      );
    }

    clearRefreshCookie(res);
    throw new AppError('Invalid refresh token. Please log in again', 401);
  }

  const user = await User.findById(oldRecord.user);

  if (!user) {
    clearRefreshCookie(res);
    throw new AppError('User no longer exists', 401);
  }

  // Rotation: create a brand new refresh token and link it to the old one
  const { accessToken, refreshTokenHash } = await createSession(user, res);
  await RefreshToken.updateOne({ _id: oldRecord._id }, { replacedByHash: refreshTokenHash });

  res.json({ success: true, accessToken });
});

module.exports = refresh;