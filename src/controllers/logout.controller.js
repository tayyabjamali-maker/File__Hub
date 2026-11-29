const RefreshToken = require('../models/refreshToken.model');
const asyncHandler = require('../utils/asyncHandler');
const { hashToken } = require('../utils/token');
const { clearRefreshCookie } = require('../services/token.service');

const logout = asyncHandler(async (req, res) => {
  const token = req.cookies.refreshToken;

  if (token) {
    await RefreshToken.updateOne(
      { tokenHash: hashToken(token), revokedAt: null },
      { revokedAt: new Date() }
    );
  }

  clearRefreshCookie(res);

  res.json({ success: true, message: 'Logged out' });
});

module.exports = logout;