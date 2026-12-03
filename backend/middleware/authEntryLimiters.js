const { rateLimit } = require('express-rate-limit');
const opts = { windowMs: 15 * 60 * 1000, standardHeaders: 'draft-7', legacyHeaders: false,
  message: { message: 'Too many attempts. Try again later.' } };
module.exports = {
  loginLimiter: rateLimit({ ...opts, limit: 15 }),
  registerLimiter: rateLimit({ ...opts, limit: 6 }),
};
