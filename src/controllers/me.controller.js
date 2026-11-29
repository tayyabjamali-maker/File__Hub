const asyncHandler = require('../utils/asyncHandler');

const me = asyncHandler(async (req, res) => {
  res.json({ success: true, user: req.user });
});

module.exports = me;