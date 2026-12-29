const pool = require("../db");

const parseId = (raw) => {
  if (!/^[1-9]\d*$/.test(String(raw))) return null;
  const value = Number(raw);
  return Number.isSafeInteger(value) ? value : null;
};

const getReason = (body) => {
  const reason = typeof body?.reason === "string" ? body.reason.trim() : "";
  return reason.length >= 10 && reason.length <= 500 ? reason : null;
};

const databaseError = (res, error, operation) => {
  console.error(`Moderation ${operation} error:`, error);
  return res.status(500).json({ message: "Server error" });
};

// Admin report queue. The user email is deliberately returned ONLY by this admin-only route.
const getModerationIssues = async (req, res) => {
  const status = String(req.query.status || "all");
  if (!["all", "visible", "hidden"].includes(status)) {
    return res.status(400).json({ message: "Invalid moderation status" });
  }
  const limit = Math.min(100, Math.max(1, Number.parseInt(req.query.limit, 10) || 50));
  const offset = Math.max(0, Number.parseInt(req.query.offset, 10) || 0);
  try {
    const result = await pool.query(
      `SELECT i.id, i.user_id, i.title, i.description, i.category_id,
              i.priority, i.status, i.latitude, i.longitude, i.image_url,
              i.moderation_status, i.moderation_reason, i.moderated_at,
              u.full_name AS reporter_name, u.email AS reporter_email, u.is_banned AS reporter_banned
       FROM issues AS i JOIN users AS u ON u.id = i.user_id
       WHERE ($1 = 'all' OR i.moderation_status = $1)
       ORDER BY i.id DESC LIMIT $2 OFFSET $3`,
      [status, limit, offset]
    );
    return res.json(result.rows);
  } catch (error) {
    return databaseError(res, error, "list issues");
  }
};

const getModerationUsers = async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT id, full_name, email, role, is_banned, ban_reason, banned_at
       FROM users ORDER BY id DESC LIMIT 200`
    );
    return res.json(result.rows);
  } catch (error) {
    return databaseError(res, error, "list users");
  }
};

const performIssueAction = (action) => async (req, res) => {
  const id = parseId(req.params.id);
  const reason = getReason(req.body);
  if (!id) return res.status(400).json({ message: "Invalid issue ID" });
  if (!reason) return res.status(400).json({ message: "Reason must contain 10–500 characters" });

  const nextStatus = action === "hide_issue" ? "hidden" : "visible";
  const existingStatus = action === "hide_issue" ? "visible" : "hidden";
  let client;
  try {
    client = await pool.connect();
    await client.query("BEGIN");
    const current = await client.query("SELECT id, user_id, moderation_status FROM issues WHERE id = $1 FOR UPDATE", [id]);
    if (!current.rows.length) {
      await client.query("ROLLBACK");
      return res.status(404).json({ message: "Issue not found" });
    }
    if (current.rows[0].moderation_status !== existingStatus) {
      await client.query("ROLLBACK");
      return res.status(409).json({ message: `Issue is already ${nextStatus}` });
    }
    if (action === "hide_issue") {
      const active = await client.query("SELECT id FROM work_orders WHERE issue_id=$1 AND stage NOT IN ('closed','cancelled')", [id]);
      if (active.rowCount || active.rows.length) {
        await client.query("ROLLBACK");
        return res.status(409).json({message:"Cancel or complete the active work order before hiding this report."});
      }
    }
    const updated = await client.query(
      `UPDATE issues
       SET moderation_status = $1, moderation_reason = $2,
           moderated_at = NOW(), moderated_by = $3
       WHERE id = $4 RETURNING id, moderation_status, moderation_reason`,
      [nextStatus, action === "hide_issue" ? reason : null, req.user.id, id]
    );
    await client.query(
      `INSERT INTO moderation_actions (admin_id, target_user_id, issue_id, action, reason)
       VALUES ($1, $2, $3, $4, $5)`,
      [req.user.id, current.rows[0].user_id, id, action, reason]
    );
    await client.query("COMMIT");
    return res.status(200).json({ message: `Issue ${nextStatus} successfully`, issue: updated.rows[0] });
  } catch (error) {
    if (client) {
      try { await client.query("ROLLBACK"); } catch (rollbackError) { console.error(rollbackError); }
    }
    return databaseError(res, error, action);
  } finally {
    if (client) client.release();
  }
};

const hideIssue = performIssueAction("hide_issue");
const restoreIssue = performIssueAction("restore_issue");

const performUserAction = (action) => async (req, res) => {
  const id = parseId(req.params.id);
  const reason = getReason(req.body);
  if (!id) return res.status(400).json({ message: "Invalid user ID" });
  if (!reason) return res.status(400).json({ message: "Reason must contain 10–500 characters" });
  if (id === Number(req.user.id)) {
    return res.status(403).json({ message: "You cannot ban or unban your own account" });
  }

  const ban = action === "ban_user";
  let client;
  try {
    client = await pool.connect();
    await client.query("BEGIN");
    const current = await client.query("SELECT id, role, is_banned, ban_version FROM users WHERE id = $1 FOR UPDATE", [id]);
    if (!current.rows.length) {
      await client.query("ROLLBACK");
      return res.status(404).json({ message: "User not found" });
    }
    if (current.rows[0].role !== "citizen") {
      await client.query("ROLLBACK");
      return res.status(403).json({ message: "This endpoint only moderates citizen accounts" });
    }
    if (Boolean(current.rows[0].is_banned) === ban) {
      await client.query("ROLLBACK");
      return res.status(409).json({ message: ban ? "User already banned" : "User is not banned" });
    }

    const updated = await client.query(
      `UPDATE users
       SET is_banned = $1, ban_reason = $2,
           session_version = session_version + 1,
           banned_at = CASE WHEN $1::boolean THEN NOW() ELSE NULL END,
           ban_version = CASE WHEN $1::boolean THEN ban_version + 1 ELSE ban_version END
       WHERE id = $3
       RETURNING id, full_name, role, is_banned, ban_reason, banned_at, ban_version`,
      [ban, ban ? reason : null, id]
    );
    // When a citizen is manually unbanned, close any pending appeal as approved.
    if (!ban) {
      await client.query(
        `UPDATE ban_appeals
         SET status = 'approved', reviewed_by = $1,
             admin_response = $2, reviewed_at = NOW()
         WHERE user_id = $3 AND ban_version = $4 AND status = 'pending'`,
        [req.user.id, `Account reinstated by administrator: ${reason}`, id, current.rows[0].ban_version]
      );
    }
    await client.query(
      `INSERT INTO moderation_actions (admin_id, target_user_id, action, reason)
       VALUES ($1, $2, $3, $4)`,
      [req.user.id, id, action, reason]
    );
    await client.query("COMMIT");
    return res.status(200).json({ message: ban ? "User banned successfully" : "User unbanned successfully", user: updated.rows[0] });
  } catch (error) {
    if (client) {
      try { await client.query("ROLLBACK"); } catch (rollbackError) { console.error(rollbackError); }
    }
    return databaseError(res, error, action);
  } finally {
    if (client) client.release();
  }
};

const banUser = performUserAction("ban_user");
const unbanUser = performUserAction("unban_user");

const getModerationActions = async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT ma.id, ma.admin_id, a.full_name AS admin_name,
              ma.target_user_id, ma.issue_id, ma.action, ma.reason, ma.created_at
       FROM moderation_actions ma
       JOIN users a ON a.id = ma.admin_id
       ORDER BY ma.created_at DESC, ma.id DESC
       LIMIT 100`
    );
    return res.json(result.rows);
  } catch (error) {
    return databaseError(res, error, "list actions");
  }
};

// Keep hidden issues invisible to citizens and field officers for detail/history/update routes.
const requireVisibleForNonAdmin = async (req, res, next) => {
  if (req.user.role === "admin") return next();
  const id = parseId(req.params.id);
  if (!id) return res.status(400).json({ message: "Invalid issue ID" });
  try {
    const result = await pool.query(
      "SELECT moderation_status FROM issues WHERE id = $1", [id]
    );
    if (!result.rows.length || result.rows[0].moderation_status !== "visible") {
      return res.status(404).json({ message: "Issue not found" });
    }
    return next();
  } catch (error) {
    return databaseError(res, error, "visibility check");
  }
};

const getVisibleIssues = async (_req, res) => {
  try {
    const result = await pool.query(
      `SELECT id, user_id, category_id, title, description, priority,
              status, latitude, longitude, image_url, created_at, updated_at
       FROM issues WHERE moderation_status = 'visible' ORDER BY id ASC`
    );
    return res.status(200).json(result.rows);
  } catch (error) {
    return databaseError(res, error, "visible issues");
  }
};

module.exports = {
  getModerationIssues,
  getModerationUsers,
  getModerationActions,
  hideIssue,
  restoreIssue,
  banUser,
  unbanUser,
  requireVisibleForNonAdmin,
  getVisibleIssues,
};
