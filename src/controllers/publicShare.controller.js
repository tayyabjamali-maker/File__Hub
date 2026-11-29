const bcrypt = require('bcryptjs');
const Share = require('../models/share.model');
const File = require('../models/file.model');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');
const { getFilePath, fileExists } = require('../services/storage.service');

// Finds the share and checks that it is still usable
async function loadValidShare(token) {
  const share = await Share.findOne({ token }).select('+passwordHash');

  if (!share) {
    throw new AppError('Share link not found', 404);
  }

  if (share.revokedAt) {
    throw new AppError('This link has been revoked', 410);
  }

  if (share.expiresAt && share.expiresAt < new Date()) {
    throw new AppError('This link has expired', 410);
  }

  const file = await File.findById(share.file);

  if (!file) {
    throw new AppError('The shared file no longer exists', 404);
  }

  return { share, file };
}

// A private link can be opened only by its owner (who must be logged in)
function checkPrivate(share, user) {
  if (!share.isPublic && (!user || !share.owner.equals(user._id))) {
    throw new AppError('This link is private', 403);
  }
}

async function checkPassword(share, password) {
  if (!share.passwordHash) return;

  if (typeof password !== 'string' || password === '') {
    throw new AppError('Password required', 401);
  }

  const isCorrect = await bcrypt.compare(password, share.passwordHash);

  if (!isCorrect) {
    throw new AppError('Wrong password', 401);
  }
}

function describeFile(share, file) {
  return {
    name: file.originalName,
    category: file.category,
    mimeType: file.mimeType,
    size: file.size,
    sharedAt: share.createdAt,
    expiresAt: share.expiresAt,
  };
}

// GET /api/s/:token
const getShareInfo = asyncHandler(async (req, res) => {
  const { share, file } = await loadValidShare(req.params.token);
  checkPrivate(share, req.user);

  // File details stay hidden until the password is entered
  if (share.passwordHash) {
    return res.json({ success: true, requiresPassword: true });
  }

  res.json({ success: true, requiresPassword: false, file: describeFile(share, file) });
});

// POST /api/s/:token/access
const accessShare = asyncHandler(async (req, res) => {
  const { share, file } = await loadValidShare(req.params.token);
  checkPrivate(share, req.user);
  await checkPassword(share, req.body.password);

  res.json({
    success: true,
    requiresPassword: Boolean(share.passwordHash),
    file: describeFile(share, file),
  });
});

// GET or POST /api/s/:token/download
const downloadShared = asyncHandler(async (req, res) => {
  const { share, file } = await loadValidShare(req.params.token);
  checkPrivate(share, req.user);
  await checkPassword(share, req.body && req.body.password);

  const filePath = getFilePath(file.storedName);

  if (!(await fileExists(filePath))) {
    throw new AppError('File is missing from storage', 404);
  }

  res.download(filePath, file.originalName);
});

module.exports = { getShareInfo, accessShare, downloadShared };