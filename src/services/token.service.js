const RefreshToken = require('../models/refreshToken.model');
const env = require('../configs/env');
const { signAccessToken, generateRefreshToken, hashToken } = require('../utils/token');

const isProduction = env.nodeEnv === 'production';

const cookieOptions = {
  httpOnly: true,
  secure: isProduction,
  sameSite: isProduction ? 'none' : 'lax',
  path: '/api/auth',
};

// Creates a new access token and a new refresh token for a user
async function createSession(user, res) {
  const accessToken = signAccessToken(user);
  const refreshToken = generateRefreshToken();
  const refreshTokenHash = hashToken(refreshToken);
  const maxAge = env.refreshTokenDays * 24 * 60 * 60 * 1000;

  await RefreshToken.create({
    user: user._id,
    tokenHash: refreshTokenHash,
    expiresAt: new Date(Date.now() + maxAge),
  });

  res.cookie('refreshToken', refreshToken, { ...cookieOptions, maxAge });

  return { accessToken, refreshTokenHash };
}

// Removes the refresh token cookie from the browser
function clearRefreshCookie(res) {
  res.clearCookie('refreshToken', cookieOptions);
}

module.exports = { createSession, clearRefreshCookie };