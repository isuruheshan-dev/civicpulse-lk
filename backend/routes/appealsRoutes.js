const express = require("express");
const router = express.Router();
const { authenticateToken, authorizeRoles } = require("../middleware/authMiddleware");
const {
  submitAppeal, appealStatus, listAppeals, reviewAppeal
} = require("../controllers/appealsController");

// Public but password-verified: banned users cannot use protected JWT routes.
router.post("/", submitAppeal);
router.post("/status", appealStatus);

// Admin-only; protects appeal text, email, and account information.
router.get("/", authenticateToken, authorizeRoles("admin"), listAppeals);
router.patch("/:id/review", authenticateToken, authorizeRoles("admin"), reviewAppeal);

module.exports = router;
