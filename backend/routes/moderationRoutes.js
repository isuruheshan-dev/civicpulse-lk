const express = require("express");
const router = express.Router();
const { authenticateToken, authorizeRoles } = require("../middleware/authMiddleware");
const {
  getModerationIssues, getModerationUsers, getModerationActions,
  hideIssue, restoreIssue, banUser, unbanUser,
} = require("../controllers/moderationController");

// Protect EVERY endpoint, including lists of users and their email addresses.
router.use(authenticateToken, authorizeRoles("admin"));

router.get("/issues", getModerationIssues);
router.get("/users", getModerationUsers);
router.get("/actions", getModerationActions);
router.patch("/issues/:id/hide", hideIssue);
router.patch("/issues/:id/restore", restoreIssue);
router.patch("/users/:id/ban", banUser);
router.patch("/users/:id/unban", unbanUser);

module.exports = router;
