const router=require('express').Router();
const {limiter,accountLimiter}=require('../middleware/rateLimits');
const c=require('../controllers/authExtrasController');
router.post('/verify-email',limiter('verify-ip',15),c.verifyEmail);
router.post('/resend-verification',limiter('resend-ip',5),accountLimiter('resend-account',4),c.resendVerification);
router.post('/forgot-password',limiter('forgot-ip',5),accountLimiter('forgot-account',4),c.forgotPassword);
router.post('/reset-password',limiter('reset-ip',10),c.resetPassword);
module.exports=router;
