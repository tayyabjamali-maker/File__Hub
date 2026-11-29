const { body } = require('express-validator');

const registerRules = [
  body('username')
    .isString().withMessage('Username is required')
    .trim()
    .isLength({ min: 3, max: 30 }).withMessage('Username must be 3 to 30 characters')
    .matches(/^[a-zA-Z0-9_]+$/).withMessage('Username can only have letters, numbers and underscore'),

  body('email')
    .isString().withMessage('Email is required')
    .trim()
    .isEmail().withMessage('Please enter a valid email'),

  body('password')
    .isString().withMessage('Password is required')
    .isLength({ min: 8, max: 72 }).withMessage('Password must be 8 to 72 characters')
    .matches(/[A-Za-z]/).withMessage('Password must have at least one letter')
    .matches(/[0-9]/).withMessage('Password must have at least one number'),
];

const loginRules = [
  body('identifier')
    .isString().withMessage('Email or username is required')
    .trim()
    .notEmpty().withMessage('Email or username is required'),

  body('password')
    .isString().withMessage('Password is required')
    .notEmpty().withMessage('Password is required'),
];

module.exports = { registerRules, loginRules };