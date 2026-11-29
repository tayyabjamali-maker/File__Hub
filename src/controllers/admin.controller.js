const mongoose = require('mongoose');
const User = require('../models/user.model');
const File = require('../models/file.model');
const Share = require('../models/share.model');
const RefreshToken = require('../models/refreshToken.model');
const env = require('../configs/env');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');
const { removeFile } = require('../services/storage.service');

// Makes search text safe to use inside a regular expression
function escapeRegex(text) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

// GET /api/admin/users?page=1&limit=20&search=ali
const listUsers = asyncHandler(async (req, res) => {
  const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
  const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 20, 1), 100);

  const filter = {};
  const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';

  if (search) {
    const pattern = new RegExp(escapeRegex(search.slice(0, 50)), 'i');
    filter.$or = [{ username: pattern }, { email: pattern }];
  }

  const [users, total] = await Promise.all([
    User.find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit),
    User.countDocuments(filter),
  ]);

  // How many files and how much storage each of these users has
  const usageRows = await File.aggregate([
    { $match: { owner: { $in: users.map((user) => user._id) } } },
    { $group: { _id: '$owner', fileCount: { $sum: 1 }, storageBytes: { $sum: '$size' } } },
  ]);

  const usageByUser = {};
  usageRows.forEach((row) => {
    usageByUser[row._id.toString()] = row;
  });

  const result = users.map((user) => {
    const usage = usageByUser[user._id.toString()];
    return {
      ...user.toJSON(),
      fileCount: usage ? usage.fileCount : 0,
      storageBytes: usage ? usage.storageBytes : 0,
    };
  });

  res.json({
    success: true,
    page,
    limit,
    total,
    totalPages: Math.ceil(total / limit),
    users: result,
  });
});

// GET /api/admin/users/:id
const getUser = asyncHandler(async (req, res) => {
  const user = await User.findById(req.params.id);

  if (!user) {
    throw new AppError('User not found', 404);
  }

  const [rows, shareLinks] = await Promise.all([
    File.aggregate([
      { $match: { owner: user._id } },
      { $group: { _id: '$category', count: { $sum: 1 }, size: { $sum: '$size' } } },
    ]),
    Share.countDocuments({ owner: user._id }),
  ]);

  const usage = { totalFiles: 0, images: 0, videos: 0, pdfs: 0, storageBytes: 0, shareLinks };

  rows.forEach((row) => {
    usage.totalFiles += row.count;
    usage.storageBytes += row.size;

    if (row._id === 'image') usage.images = row.count;
    if (row._id === 'video') usage.videos = row.count;
    if (row._id === 'pdf') usage.pdfs = row.count;
  });

  res.json({ success: true, user, usage });
});

// DELETE /api/admin/users/:id
const deleteUser = asyncHandler(async (req, res) => {
  const user = await User.findById(req.params.id);

  if (!user) {
    throw new AppError('User not found', 404);
  }

  if (user._id.equals(req.user._id)) {
    throw new AppError('You cannot delete your own account here', 403);
  }

  if (user.role === 'admin') {
    throw new AppError('Admin accounts cannot be deleted from the API', 403);
  }

  // Delete the disk files first. If this fails, nothing else is deleted.
  const files = await File.find({ owner: user._id });
  for (const file of files) {
    await removeFile(file.storedName);
  }

  await File.deleteMany({ owner: user._id });
  await Share.deleteMany({ owner: user._id });
  await RefreshToken.deleteMany({ user: user._id });
  await user.deleteOne();

  res.json({ success: true, message: 'User and all their data deleted' });
});

// GET /api/admin/stats
const getSystemStats = asyncHandler(async (req, res) => {
  const now = new Date();

  const [totalUsers, totalAdmins, totalFiles, storageRows, totalShares, activeShares] =
    await Promise.all([
      User.countDocuments(),
      User.countDocuments({ role: 'admin' }),
      File.countDocuments(),
      File.aggregate([{ $group: { _id: null, size: { $sum: '$size' } } }]),
      Share.countDocuments(),
      Share.countDocuments({
        revokedAt: null,
        $or: [{ expiresAt: null }, { expiresAt: { $gt: now } }],
      }),
    ]);

  res.json({
    success: true,
    stats: {
      users: { total: totalUsers, admins: totalAdmins },
      files: { total: totalFiles, storageBytes: storageRows[0] ? storageRows[0].size : 0 },
      shares: { total: totalShares, active: activeShares },
      server: {
        nodeVersion: process.version,
        environment: env.nodeEnv,
        uptimeSeconds: Math.floor(process.uptime()),
        database: mongoose.connection.readyState === 1 ? 'connected' : 'not connected',
      },
    },
  });
});

module.exports = { listUsers, getUser, deleteUser, getSystemStats };