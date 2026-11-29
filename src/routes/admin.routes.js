const express = require('express');

const { protect, restrictTo } = require('../middleware/auth.middleware');
const {
  listUsers,
  getUser,
  deleteUser,
  getSystemStats,
} = require('../controllers/admin.controller');

const router = express.Router();

// Every admin route needs a logged-in user whose role is "admin"
router.use(protect, restrictTo('admin'));

router.get('/stats', getSystemStats);
router.get('/users', listUsers);
router.get('/users/:id', getUser);
router.delete('/users/:id', deleteUser);

module.exports = router;