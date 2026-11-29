const fs = require('fs');
const path = require('path');
const env = require('../configs/env');

// Builds the full path of a stored file. path.basename blocks tricks like "../../x"
function getFilePath(storedName) {
  return path.join(env.uploadDir, path.basename(storedName));
}

async function fileExists(filePath) {
  try {
    await fs.promises.access(filePath);
    return true;
  } catch (error) {
    return false;
  }
}

// Deletes a stored file. If it is already missing, that is fine.
async function removeFile(storedName) {
  try {
    await fs.promises.unlink(getFilePath(storedName));
  } catch (error) {
    if (error.code !== 'ENOENT') {
      throw error;
    }
  }
}

module.exports = { getFilePath, fileExists, removeFile };