const express = require('express');

const { protect, optionalAuth } = require('../middleware/auth.middleware');
const validate = require('../middleware/validate.middleware');
const { shareAccessLimiter } = require('../middleware/rateLimit.middleware');
const { createShareRules, accessRules } = require('../validator/share.validator');
const { createShare, listShares, revokeShare } = require('../controllers/share.controller');
const {
  getShareInfo,
  accessShare,
  downloadShared,
} = require('../controllers/publicShare.controller');

const router = express.Router();

// Owner routes (login required)
router.post('/files/:id/share', protect, createShareRules, validate, createShare);
router.get('/files/:id/shares', protect, listShares);
router.delete('/shares/:id', protect, revokeShare);

// Public routes (anyone with the link)
router.get('/s/:token', optionalAuth, getShareInfo);
router.post('/s/:token/access', shareAccessLimiter, optionalAuth, accessRules, validate, accessShare);
router.get('/s/:token/download', shareAccessLimiter, optionalAuth, downloadShared);
router.post('/s/:token/download', shareAccessLimiter, optionalAuth, downloadShared);

module.exports = router;