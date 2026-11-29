const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '..', '.env') });

const requiredVariables = ['MONGO_URI_LOCAL', 'JWT_ACCESS_SECRET', 'JWT_REFRESH_SECRET'];

function stopWithMessage(message) {
  console.error(message);
  process.exit(1);
}

requiredVariables.forEach((name) => {
  if (!process.env[name]) {
    stopWithMessage(`Missing environment variable: ${name}. Please check your .env file.`);
  }
});

if (process.env.JWT_ACCESS_SECRET.length < 32 || process.env.JWT_REFRESH_SECRET.length < 32) {
  stopWithMessage('JWT secrets must be at least 32 characters long.');
}

if (process.env.JWT_ACCESS_SECRET === process.env.JWT_REFRESH_SECRET) {
  stopWithMessage('JWT_ACCESS_SECRET and JWT_REFRESH_SECRET must be different.');
}

const maxFileMB = Number(process.env.MAX_FILE_MB) || 50;

if (maxFileMB >= 100) {
  stopWithMessage('MAX_FILE_MB must be below 100.');
}

module.exports = {
  port: Number(process.env.PORT) || 5000,
  nodeEnv: process.env.NODE_ENV || 'development',
  mongoUri: process.env.MONGO_URI_ATLAS || process.env.MONGO_URI_LOCAL,
  jwtAccessSecret: process.env.JWT_ACCESS_SECRET,
  jwtRefreshSecret: process.env.JWT_REFRESH_SECRET,
  accessTokenExpires: process.env.ACCESS_TOKEN_EXPIRES || '15m',
  refreshTokenDays: Number(process.env.REFRESH_TOKEN_DAYS) || 7,
  clientUrls: (process.env.CLIENT_URL || '')
    .split(',')
    .map((url) => url.trim())
    .filter(Boolean),
  uploadDir: path.join(__dirname, '..', 'uploads'),
  limits: {
    maxImages: 3,
    maxVideos: 1,
    maxPdfs: 2,
    maxFileMB,
    maxVideoMB: Number(process.env.MAX_VIDEO_MB) || 500,
  },
};