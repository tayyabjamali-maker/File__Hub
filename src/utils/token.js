const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const env = require('../configs/env');

// Creates a short-lived access token that holds only the user id
function signAccessToken(user) {
  return jwt.sign({ id: user._id }, env.jwtAccessSecret, {
    expiresIn: env.accessTokenExpires,
  });
}

// Checks the signature and expiry. Throws an error if the token is bad.
function verifyAccessToken(token) {
  return jwt.verify(token, env.jwtAccessSecret, { algorithms: ['HS256'] });
}

// Creates a random refresh token (a long unpredictable text)
function generateRefreshToken() {
  return crypto.randomBytes(48).toString('hex');
}

// Makes a hash of a token, so we never store the real token in the database
function hashToken(token) {
  return crypto.createHmac('sha256', env.jwtRefreshSecret).update(token).digest('hex');
}

module.exports = {
  signAccessToken,
  verifyAccessToken,
  generateRefreshToken,
  hashToken,
};