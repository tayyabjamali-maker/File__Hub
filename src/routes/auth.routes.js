const express = require('express');

const register = require('../controllers/register.controller');
const login = require('../controllers/login.controller');
const refresh = require('../controllers/refresh.controller');
const logout = require('../controllers/logout.controller');
const me = require('../controllers/me.controller');

const { registerRules, loginRules } = require('../validator/auth.validator');
const validate = require('../middleware/validate.middleware');
const { protect } = require('../middleware/auth.middleware');
const { loginLimiter, registerLimiter } = require('../middleware/rateLimit.middleware');

const router = express.Router();

router.post('/register', registerLimiter, registerRules, validate, register);
router.post('/login', loginLimiter, loginRules, validate, login);
router.post('/refresh', refresh);
router.post('/logout', logout);
router.get('/me', protect, me);

module.exports = router;