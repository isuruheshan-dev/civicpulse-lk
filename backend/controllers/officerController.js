const pool = require("../db");

// GET /api/officer/issues
const getAssignedIssues = async (req, res) => {
  try {
    const officerId = req.user.id;

    const result = await pool.query(
      `
      SELECT
        i.id,
        i.title,
        i.description,
        i.priority,
        i.status,
        i.latitude,
        i.longitude,
        i.image_url,
        i.created_at,
        c.name AS category,
        a.assigned_at, w.stage AS work_order_stage
      FROM assignments a
      JOIN issues i
        ON i.id = a.issue_id
      LEFT JOIN categories c
        ON c.id = i.category_id
      LEFT JOIN work_orders w ON w.issue_id = i.id
      WHERE a.officer_id = $1
        AND i.moderation_status = 'visible'
        AND a.id = (SELECT MAX(a2.id) FROM assignments a2 WHERE a2.issue_id = i.id)
      ORDER BY
        CASE
          WHEN i.status = 'assigned' THEN 1
          WHEN i.status = 'in_progress' THEN 2
          WHEN i.status = 'resolved' THEN 3
          ELSE 4
        END,
        a.assigned_at DESC
      `,
      [officerId]
    );

    res.json(result.rows);

  } catch (error) {
    console.error("Get assigned issues error:", error);

    res.status(500).json({
      message: "Failed to fetch assigned issues",
    });
  }
};


// PUT /api/officer/issues/:id/status
// The old endpoint is intentionally disabled to prevent inspection bypass.
const updateIssueStatus = (_req, res) => res.status(409).json({
  message: "Use Work Orders for inspection and authorized work start. Completion verification is not enabled yet."
});

module.exports = {
  getAssignedIssues,
  updateIssueStatus,
};