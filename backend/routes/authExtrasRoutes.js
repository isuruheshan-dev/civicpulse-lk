const router = require('express').Router();
const { rateLimit } = require('express-rate-limit');
const controller = require('../controllers/authExtrasController');

// Rate limiting per client IP; also apply proxy-aware configuration after deployment.
const limiter = (max) => rateLimit({ windowMs: 15 * 60 * 1000, limit: max,
  standardHeaders: 'draft-7', legacyHeaders: false,
  message: { message: 'Too many requests. Try again later.' } });

router.post('/verify-email', limiter(15), controller.verifyEmail);
router.post('/resend-verification', limiter(5), controller.resendVerification);
router.post('/forgot-password', limiter(5), controller.forgotPassword);
router.post('/reset-password', limiter(10), controller.resetPassword);
module.exports = router;
