const File = require('../models/file.model');
const AppError = require('../utils/AppError');

// Finds a file only if it belongs to the logged-in user
async function findOwnedFile(fileId, userId) {
  const file = await File.findById(fileId);

  if (!file || !file.owner.equals(userId)) {
    throw new AppError('File not found', 404);
  }

  return file;
}

module.exports = { findOwnedFile };