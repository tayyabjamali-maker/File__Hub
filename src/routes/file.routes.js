const express = require('express');

const { protect } = require('../middleware/auth.middleware');
const { uploadLimiter } = require('../middleware/rateLimit.middleware');
const upload = require('../middleware/upload.middleware');
const {
  uploadFiles,
  listFiles,
  getStats,
  downloadFile,
  previewFile,
  deleteFile,
} = require('../controllers/file.controller');

const router = express.Router();

// Every file route needs a logged-in user
router.use(protect);

router.post('/', uploadLimiter, upload, uploadFiles);
router.get('/', listFiles);
router.get('/stats', getStats);
router.get('/:id/download', downloadFile);
router.get('/:id/preview', previewFile);
router.delete('/:id', deleteFile);

module.exports = router;