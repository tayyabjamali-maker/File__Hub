const { body } = require('express-validator');

const createShareRules = [
  body('isPublic')
    .optional()
    .isBoolean().withMessage('isPublic must be true or false')
    .toBoolean(),

  body('password')
    .optional({ nullable: true, checkFalsy: true })
    .isString().withMessage('Password must be text')
    .isLength({ min: 4, max: 72 }).withMessage('Share password must be 4 to 72 characters'),

  body('expiresAt')
    .optional({ nullable: true, checkFalsy: true })
    .isISO8601().withMessage('expiresAt must be a valid date')
    .custom((value) => new Date(value) > new Date())
    .withMessage('expiresAt must be in the future'),
];

const accessRules = [
  body('password')
    .isString().withMessage('Password is required')
    .notEmpty().withMessage('Password is required'),
];

module.exports = { createShareRules, accessRules };