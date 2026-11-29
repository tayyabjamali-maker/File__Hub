const fs = require('fs');
const path = require('path');

const allowedTypes = {
  image: {
    mimes: ['image/jpeg', 'image/png', 'image/webp', 'image/gif'],
    extensions: ['.jpg', '.jpeg', '.png', '.webp', '.gif'],
  },
  video: {
    mimes: ['video/mp4', 'video/webm', 'video/quicktime'],
    extensions: ['.mp4', '.webm', '.mov'],
  },
  pdf: {
    mimes: ['application/pdf'],
    extensions: ['.pdf'],
  },
};

// Returns "image", "video" or "pdf". Returns null if the file is not allowed.
function getCategory(mimeType, fileName) {
  const extension = path.extname(fileName).toLowerCase();

  for (const [category, rule] of Object.entries(allowedTypes)) {
    if (rule.mimes.includes(mimeType) && rule.extensions.includes(extension)) {
      return category;
    }
  }

  return null;
}

// Reads the first bytes of the saved file and checks they match the real format
async function hasValidSignature(filePath, category) {
  const handle = await fs.promises.open(filePath, 'r');

  try {
    const buffer = Buffer.alloc(12);
    await handle.read(buffer, 0, 12, 0);

    const startsWith = (bytes, offset = 0) =>
      bytes.every((byte, index) => buffer[offset + index] === byte);

    if (category === 'pdf') {
      return startsWith([0x25, 0x50, 0x44, 0x46]); // %PDF
    }

    if (category === 'image') {
      return (
        startsWith([0xff, 0xd8, 0xff]) || // JPEG
        startsWith([0x89, 0x50, 0x4e, 0x47]) || // PNG
        startsWith([0x47, 0x49, 0x46, 0x38]) || // GIF
        (startsWith([0x52, 0x49, 0x46, 0x46]) && startsWith([0x57, 0x45, 0x42, 0x50], 8)) // WEBP
      );
    }

    if (category === 'video') {
      return (
        startsWith([0x66, 0x74, 0x79, 0x70], 4) || // MP4 / MOV
        startsWith([0x1a, 0x45, 0xdf, 0xa3]) // WEBM
      );
    }

    return false;
  } finally {
    await handle.close();
  }
}

module.exports = { getCategory, hasValidSignature };