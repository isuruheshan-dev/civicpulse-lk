const express = require("express");
const router = express.Router();
const { authenticateToken, authorizeRoles } = require("../middleware/authMiddleware");
const {
  submitAppeal, appealStatus, listAppeals, reviewAppeal
} = require("../controllers/appealsController");
const {limiter,accountLimiter}=require('../middleware/rateLimits');
const appealLimiter=limiter('appeal-ip',10);
const appealAccountLimiter=accountLimiter('appeal-account',8);

// Public but password-verified: banned users cannot use protected JWT routes.
router.post(
  "/",
  appealLimiter,
  appealAccountLimiter,
  submitAppeal
);

router.post(
  "/status",
  appealLimiter,
  appealAccountLimiter,
  appealStatus
);

// Admin-only; protects appeal text, email, and account information.
router.get("/", authenticateToken, authorizeRoles("admin"), listAppeals);
router.patch("/:id/review", authenticateToken, authorizeRoles("admin"), reviewAppeal);

module.exports = router;
