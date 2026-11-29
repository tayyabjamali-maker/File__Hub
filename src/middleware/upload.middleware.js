const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const multer = require('multer');

const env = require('../configs/env');
const AppError = require('../utils/AppError');
const { getCategory } = require('../utils/fileTypes');

// Make sure the uploads folder exists
fs.mkdirSync(env.uploadDir, { recursive: true });

const storage = multer.diskStorage({
  destination: (req, file, callback) => {
    callback(null, env.uploadDir);
  },
  filename: (req, file, callback) => {
    const extension = path.extname(file.originalname).toLowerCase();
    const randomName = crypto.randomBytes(16).toString('hex');
    callback(null, randomName + extension);
  },
});

function fileFilter(req, file, callback) {
  const category = getCategory(file.mimetype, file.originalname);

  if (!category) {
    return callback(
      new AppError(
        'Only images (jpg, png, webp, gif), videos (mp4, webm, mov) and PDF files are allowed',
        400
      )
    );
  }

  callback(null, true);
}

// Multer has one size limit, so we use the bigger one here.
// The exact limit for each type is checked again in the controller.
const biggestLimitMB = Math.max(env.limits.maxFileMB, env.limits.maxVideoMB);

const upload = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: biggestLimitMB * 1024 * 1024,
    files: 6,
  },
});

module.exports = upload.array('files', 6);