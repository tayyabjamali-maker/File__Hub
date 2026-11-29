const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const Share = require('../models/share.model');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');
const { findOwnedFile } = require('../services/file.service');

function getStatus(share) {
  if (share.revokedAt) return 'revoked';
  if (share.expiresAt && share.expiresAt < new Date()) return 'expired';
  return 'active';
}

// The data we send to the owner. The password hash is never included.
function formatShare(share) {
  return {
    id: share._id,
    file: share.file,
    token: share.token,
    isPublic: share.isPublic,
    hasPassword: Boolean(share.passwordHash),
    expiresAt: share.expiresAt,
    revokedAt: share.revokedAt,
    createdAt: share.createdAt,
    status: getStatus(share),
  };
}

// POST /api/files/:id/share
const createShare = asyncHandler(async (req, res) => {
  const file = await findOwnedFile(req.params.id, req.user._id);
  const { isPublic = true, password, expiresAt } = req.body;

  const share = await Share.create({
    file: file._id,
    owner: req.user._id,
    token: crypto.randomBytes(32).toString('base64url'),
    isPublic,
    passwordHash: password ? await bcrypt.hash(password, 12) : null,
    expiresAt: expiresAt ? new Date(expiresAt) : null,
  });

  res.status(201).json({
    success: true,
    message: 'Share link created',
    share: formatShare(share),
  });
});

// GET /api/files/:id/shares
const listShares = asyncHandler(async (req, res) => {
  const file = await findOwnedFile(req.params.id, req.user._id);

  const shares = await Share.find({ file: file._id })
    .select('+passwordHash')
    .sort({ createdAt: -1 });

  res.json({
    success: true,
    count: shares.length,
    shares: shares.map(formatShare),
  });
});

// DELETE /api/shares/:id
const revokeShare = asyncHandler(async (req, res) => {
  const share = await Share.findById(req.params.id);

  if (!share || !share.owner.equals(req.user._id)) {
    throw new AppError('Share link not found', 404);
  }

  if (!share.revokedAt) {
    await Share.updateOne({ _id: share._id }, { revokedAt: new Date() });
  }

  res.json({ success: true, message: 'Share link revoked' });
});

module.exports = { createShare, listShares, revokeShare };