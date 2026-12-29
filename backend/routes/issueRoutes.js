const express = require("express");
const router = express.Router();
const upload = require("../middleware/upload");
const { authenticateToken, authorizeRoles } = require("../middleware/authMiddleware");
const {
  getAllIssues, getIssueById, createIssue, updateIssue, getIssueHistory,
} = require("../controllers/issueController");
const {
  getVisibleIssues, requireVisibleForNonAdmin, hideIssue,
} = require("../controllers/moderationController");

router.use(authenticateToken);
const {issuePage}=require("../controllers/issuePageController");

router.get("/", (req, res) =>
  req.query.view === "page" ? issuePage(req,res) : req.user.role === "admin" ? getAllIssues(req, res) : getVisibleIssues(req, res)
);
router.get("/:id/history", requireVisibleForNonAdmin, getIssueHistory);
router.get("/:id", requireVisibleForNonAdmin, getIssueById);
router.post("/", authorizeRoles("citizen", "admin"), upload.single("image"), createIssue);
// Field officers must use their assignment-scoped status endpoint.
router.put("/:id", authorizeRoles("admin"), updateIssue);

// Compatibility: DELETE now hides the issue instead of permanently deleting it.
// The caller must send JSON { "reason": "10+ character explanation" }.
router.delete("/:id", authorizeRoles("admin"), hideIssue);

module.exports = router;
