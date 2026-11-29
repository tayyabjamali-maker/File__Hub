const File = require('../models/file.model');
const Share = require('../models/share.model');
const env = require('../configs/env');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');
const { getCategory, hasValidSignature } = require('../utils/fileTypes');
const { getFilePath, fileExists, removeFile } = require('../services/storage.service');
const { findOwnedFile } = require('../services/file.service');

// POST /api/files
const uploadFiles = asyncHandler(async (req, res) => {
  const files = req.files || [];

  if (files.length === 0) {
    throw new AppError('Please choose at least one file (field name must be "files")', 400);
  }

  try {
    const checkedFiles = [];

    // 1. Check every file: real format and size limit
    for (const file of files) {
      const category = getCategory(file.mimetype, file.originalname);

      const signatureIsValid = await hasValidSignature(file.path, category);
      if (!signatureIsValid) {
        throw new AppError(`"${file.originalname}" is not a real ${category} file`, 400);
      }

      const maxMB = category === 'video' ? env.limits.maxVideoMB : env.limits.maxFileMB;
      if (file.size > maxMB * 1024 * 1024) {
        throw new AppError(`"${file.originalname}" is too large. Maximum for ${category} is ${maxMB} MB`, 413);
      }

      checkedFiles.push({ file, category });
    }

    // 2. Check how many files of each type the user is allowed to keep
    const maxByCategory = {
      image: env.limits.maxImages,
      video: env.limits.maxVideos,
      pdf: env.limits.maxPdfs,
    };

    for (const category of Object.keys(maxByCategory)) {
      const incoming = checkedFiles.filter((item) => item.category === category).length;
      if (incoming === 0) continue;

      const existing = await File.countDocuments({ owner: req.user._id, category });

      if (existing + incoming > maxByCategory[category]) {
        throw new AppError(
          `You can keep at most ${maxByCategory[category]} ${category} file(s). You already have ${existing}.`,
          400
        );
      }
    }

    // 3. Save the information in the database
    const savedFiles = await File.insertMany(
      checkedFiles.map(({ file, category }) => ({
        owner: req.user._id,
        originalName: file.originalname.slice(0, 200),
        storedName: file.filename,
        mimeType: file.mimetype,
        category,
        size: file.size,
      }))
    );

    res.status(201).json({
      success: true,
      message: 'Files uploaded successfully',
      files: savedFiles,
    });
  } catch (error) {
    // Something failed: clean up so the disk and the database stay in sync
    const storedNames = files.map((file) => file.filename);
    await File.deleteMany({ storedName: { $in: storedNames } });
    await Promise.all(storedNames.map((name) => removeFile(name).catch(() => {})));
    throw error;
  }
});

// GET /api/files   (optional: ?category=image)
const listFiles = asyncHandler(async (req, res) => {
  const filter = { owner: req.user._id };

  if (['image', 'video', 'pdf'].includes(req.query.category)) {
    filter.category = req.query.category;
  }

  const files = await File.find(filter).sort({ createdAt: -1 });

  res.json({ success: true, count: files.length, files });
});

// GET /api/files/stats
const getStats = asyncHandler(async (req, res) => {
  const rows = await File.aggregate([
    { $match: { owner: req.user._id } },
    { $group: { _id: '$category', count: { $sum: 1 }, size: { $sum: '$size' } } },
  ]);

  const stats = { totalFiles: 0, images: 0, videos: 0, pdfs: 0, storageUsedBytes: 0 };

  rows.forEach((row) => {
    stats.totalFiles += row.count;
    stats.storageUsedBytes += row.size;

    if (row._id === 'image') stats.images = row.count;
    if (row._id === 'video') stats.videos = row.count;
    if (row._id === 'pdf') stats.pdfs = row.count;
  });

  res.json({ success: true, stats });
});

// GET /api/files/:id/download
const downloadFile = asyncHandler(async (req, res) => {
  const file = await findOwnedFile(req.params.id, req.user._id);
  const filePath = getFilePath(file.storedName);

  if (!(await fileExists(filePath))) {
    throw new AppError('File is missing from storage', 404);
  }

  res.download(filePath, file.originalName);
});

// GET /api/files/:id/preview   (images only)
const previewFile = asyncHandler(async (req, res) => {
  const file = await findOwnedFile(req.params.id, req.user._id);

  if (file.category !== 'image') {
    throw new AppError('Preview is available only for images', 400);
  }

  const filePath = getFilePath(file.storedName);

  if (!(await fileExists(filePath))) {
    throw new AppError('File is missing from storage', 404);
  }

  res.sendFile(filePath, {
    headers: {
      'Content-Type': file.mimeType,
      'X-Content-Type-Options': 'nosniff',
    },
  });
});

// DELETE /api/files/:id
const deleteFile = asyncHandler(async (req, res) => {
  const file = await findOwnedFile(req.params.id, req.user._id);

  // Delete from disk first. If this fails, the record stays and the user can try again.
  await removeFile(file.storedName);
  await Share.deleteMany({ file: file._id });
  await file.deleteOne();

  res.json({ success: true, message: 'File deleted' });
});

module.exports = {
  uploadFiles,
  listFiles,
  getStats,
  downloadFile,
  previewFile,
  deleteFile,
};