const pool = require("../db");
const cloudinary = require("../config/cloudinary");

const ALLOWED_PRIORITIES = ["low", "medium", "high"];
const ALLOWED_STATUSES = ["submitted", "assigned", "in_progress", "resolved"];

// A basic spam filter. This cannot reliably identify all meaningless text.
const looksLikeKeyboardSpam = (text) => {
  const words = text.match(/[A-Za-z]+/g) || [];

  return (
    /(.)\1{4,}/iu.test(text) ||
    /\b(qwerty|asdfgh|zxcvbn|lorem ipsum)\b/i.test(text) ||
    words.some((word) => word.length >= 10 && !/[aeiouy]/i.test(word))
  );
};

const validPositiveId = (value) =>
  typeof value === "string" && /^[1-9]\d*$/.test(value) && Number.isSafeInteger(Number(value));

const validateIssueFields = (body, { requirePriority = false } = {}) => {
  const { category_id, title, description, priority, latitude, longitude } = body || {};

  if (typeof title !== "string" || typeof description !== "string") {
    return { error: "Title and description are required" };
  }

  const cleanTitle = title.trim();
  const cleanDescription = description.trim();

  if (cleanTitle.length < 8 || cleanTitle.length > 100) {
    return { error: "Title must contain 8–100 characters" };
  }

  if (cleanDescription.length < 30 || cleanDescription.length > 1500) {
    return { error: "Description must contain 30–1500 characters" };
  }

  if (cleanDescription.split(/\s+/).length < 5) {
    return { error: "Description must contain at least 5 words" };
  }

  if (looksLikeKeyboardSpam(cleanTitle) || looksLikeKeyboardSpam(cleanDescription)) {
    return { error: "Please enter meaningful report information" };
  }

  const categoryString = typeof category_id === "number" || typeof category_id === "string"
    ? String(category_id)
    : "";

  if (!validPositiveId(categoryString)) {
    return { error: "Please select a valid category" };
  }

  if (requirePriority && (priority === undefined || priority === null || priority === "")) {
    return { error: "Priority is required" };
  }

  const cleanPriority = priority === undefined || priority === null || priority === ""
    ? "medium"
    : typeof priority === "string"
      ? priority.trim().toLowerCase()
      : "";

  if (!ALLOWED_PRIORITIES.includes(cleanPriority)) {
    return { error: "Priority must be low, medium, or high" };
  }

  const hasLatitude = latitude !== undefined && latitude !== null && String(latitude).trim() !== "";
  const hasLongitude = longitude !== undefined && longitude !== null && String(longitude).trim() !== "";

  if (!hasLatitude || !hasLongitude) {
    return { error: "Please select an issue location on the map" };
  }

  if (
    !["string", "number"].includes(typeof latitude) ||
    !["string", "number"].includes(typeof longitude)
  ) {
    return { error: "Invalid latitude or longitude" };
  }

  const parsedLatitude = Number(latitude);
  const parsedLongitude = Number(longitude);

  if (
    !Number.isFinite(parsedLatitude) ||
    !Number.isFinite(parsedLongitude) ||
    parsedLatitude < -90 || parsedLatitude > 90 ||
    parsedLongitude < -180 || parsedLongitude > 180
  ) {
    return { error: "Invalid latitude or longitude" };
  }

  return {
    value: {
      category_id: Number(categoryString),
      title: cleanTitle,
      description: cleanDescription,
      priority: cleanPriority,
      latitude: parsedLatitude,
      longitude: parsedLongitude,
    },
  };
};

// Verify file *bytes*, not just the MIME type provided by the browser.
const isSupportedImage = (file) => {
  if (!file || !Buffer.isBuffer(file.buffer)) return false;
  const b = file.buffer;

  if (file.mimetype === "image/jpeg") {
    return b.length >= 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff;
  }
  if (file.mimetype === "image/png") {
    return b.length >= 8 && b.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
  }
  if (file.mimetype === "image/webp") {
    return b.length >= 12 && b.toString("ascii", 0, 4) === "RIFF" && b.toString("ascii", 8, 12) === "WEBP";
  }
  return false;
};

const uploadToCloudinary = (fileBuffer) =>
  new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      { folder: "civicpulse/issues", resource_type: "image" },
      (error, result) => error ? reject(error) : resolve(result)
    );
    stream.end(fileBuffer);
  });

const getAllIssues = async (req, res) => {
  try {
    const result = await pool.query("SELECT * FROM issues ORDER BY id ASC");
    return res.status(200).json(result.rows);
  } catch (error) {
    console.error("Get issues error:", error);
    return res.status(500).json({ message: "Server error" });
  }
};

const getIssueById = async (req, res) => {
  const { id } = req.params;
  if (!validPositiveId(id)) {
    return res.status(400).json({ message: "Invalid issue ID" });
  }
  try {
    const result = await pool.query(req.user.role==="admin"?"SELECT * FROM issues WHERE id=$1":"SELECT id,user_id,category_id,title,description,priority,status,latitude,longitude,image_url,created_at,updated_at FROM issues WHERE id=$1 AND moderation_status='visible'", [id]);
    if (result.rows.length === 0) {
      return res.status(404).json({ message: "Issue not found" });
    }
    return res.status(200).json(result.rows[0]);
  } catch (error) {
    console.error("Get issue error:", error);
    return res.status(500).json({ message: "Server error" });
  }
};

const createIssue = async (req, res) => {
  if (!req.user?.id) {
    return res.status(401).json({ message: "Please log in first" });
  }

  const validation = validateIssueFields(req.body);
  if (validation.error) {
    return res.status(400).json({ message: validation.error });
  }

  if (!req.file) {
    return res.status(400).json({ message: "Please upload a photo of the issue" });
  }
  if (!isSupportedImage(req.file)) {
    return res.status(400).json({ message: "Only valid JPG, PNG, or WebP photos are allowed" });
  }

  const fields = validation.value;
  let client;
  let transactionStarted = false;
  let cloudinaryPublicId = null;

  try {
    const uploadedImage = await uploadToCloudinary(req.file.buffer);
    cloudinaryPublicId = uploadedImage.public_id;

    client = await pool.connect();
    await client.query("BEGIN");
    transactionStarted = true;

    const issueResult = await client.query(
      `INSERT INTO issues
       (user_id, category_id, title, description, priority, status, latitude, longitude, image_url)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
       RETURNING *`,
      [
        req.user.id, fields.category_id, fields.title, fields.description,
        fields.priority, "submitted", fields.latitude, fields.longitude,
        uploadedImage.secure_url,
      ]
    );

    const newIssue = issueResult.rows[0];

    await client.query(
      `INSERT INTO issue_status_history (issue_id, status, changed_by, note)
       VALUES ($1, $2, $3, $4)`,
      [newIssue.id, "submitted", req.user.id, "Issue submitted"]
    );

    await client.query("COMMIT");
    transactionStarted = false;

    return res.status(201).json({
      message: "Issue submitted successfully",
      issue: newIssue,
    });
  } catch (error) {
    if (client && transactionStarted) {
      try {
        await client.query("ROLLBACK");
      } catch (rollbackError) {
        console.error("Rollback failed:", rollbackError);
      }
    }

    // Avoid leaving an orphaned Cloudinary photo when the database insert fails.
    if (cloudinaryPublicId) {
      try {
        await cloudinary.uploader.destroy(cloudinaryPublicId);
      } catch (cleanupError) {
        console.error("Cloudinary cleanup failed:", cleanupError);
      }
    }

    console.error("Create issue error:", error);
    if (error.code === "23503") {
      return res.status(400).json({ message: "Invalid category or related record" });
    }
    return res.status(500).json({ message: "Server error while submitting issue" });
  } finally {
    if (client) client.release();
  }
};

const updateIssue = async (req, res) => {
  if (!req.user?.id) {
    return res.status(401).json({ message: "Please log in first" });
  }

  const { id } = req.params;
  if (!validPositiveId(id)) {
    return res.status(400).json({ message: "Invalid issue ID" });
  }

  // This endpoint remains a full update, as in your original controller.
  const validation = validateIssueFields(req.body, { requirePriority: true });
  if (validation.error) {
    return res.status(400).json({ message: validation.error });
  }

  const { status } = req.body || {};
  const cleanStatus = typeof status === "string" ? status.trim().toLowerCase() : "";
  if (!ALLOWED_STATUSES.includes(cleanStatus)) {
    return res.status(400).json({ message: "Invalid issue status" });
  }

  let client;
  let transactionStarted = false;

  try {
    client = await pool.connect();
    await client.query("BEGIN");
    transactionStarted = true;

    const oldIssueResult = await client.query(
      "SELECT * FROM issues WHERE id = $1 FOR UPDATE",
      [id]
    );
    if (oldIssueResult.rows.length === 0) {
      await client.query("ROLLBACK");
      transactionStarted = false;
      return res.status(404).json({ message: "Issue not found" });
    }

    const oldIssue = oldIssueResult.rows[0];
    // Assignment and work-order endpoints own issue lifecycle transitions.
    if (oldIssue.status !== cleanStatus) {
      await client.query("ROLLBACK");
      transactionStarted = false;
      return res.status(409).json({message: "Use the assignment and work order workflow to change status"});
    }
    // Prevent a field officer from changing a report hidden by moderation.
    if (oldIssue.moderation_status === "hidden" && req.user.role !== "admin") {
      await client.query("ROLLBACK");
      transactionStarted = false;
      return res.status(404).json({ message: "Issue not found" });
    }
    const activeOrder = await client.query("SELECT id FROM work_orders WHERE issue_id=$1 AND stage <> 'cancelled'", [id]);
    if (activeOrder.rows.length) {
      await client.query("ROLLBACK");
      transactionStarted = false;
      return res.status(409).json({message: "The original report cannot be edited while an active work order exists"});
    }
    const fields = validation.value;
    const nextImageUrl = oldIssue.image_url;

    if (nextImageUrl !== null && typeof nextImageUrl !== "string") {
      await client.query("ROLLBACK");
      transactionStarted = false;
      return res.status(400).json({ message: "Invalid image URL" });
    }

    const result = await client.query(
      `UPDATE issues
       SET category_id = $1, title = $2, description = $3,
           priority = $4, status = $5, latitude = $6,
           longitude = $7, image_url = $8,
           updated_at = CURRENT_TIMESTAMP
       WHERE id = $9 RETURNING *`,
      [
        fields.category_id, fields.title, fields.description, fields.priority,
        cleanStatus, fields.latitude, fields.longitude, nextImageUrl, id,
      ]
    );

    if (oldIssue.status !== cleanStatus) {
      await client.query(
        `INSERT INTO issue_status_history (issue_id, status, changed_by, note)
         VALUES ($1, $2, $3, $4)`,
        [id, cleanStatus, req.user.id, `Status changed from ${oldIssue.status} to ${cleanStatus}`]
      );
    }

    await client.query("COMMIT");
    transactionStarted = false;
    return res.status(200).json({
      message: "Issue updated successfully",
      issue: result.rows[0],
    });
  } catch (error) {
    if (client && transactionStarted) {
      try {
        await client.query("ROLLBACK");
      } catch (rollbackError) {
        console.error("Rollback failed:", rollbackError);
      }
    }
    console.error("Update issue error:", error);
    if (error.code === "23503") {
      return res.status(400).json({ message: "Invalid category or related record" });
    }
    return res.status(500).json({ message: "Server error" });
  } finally {
    if (client) client.release();
  }
};

// Hard deletion has been disabled. The DELETE route now uses
// moderationController.hideIssue and stores an audit record.
const deleteIssue = (_req, res) => res.status(405).json({
  message: "Use the admin moderation endpoint to hide or restore reports",
});

const getIssueHistory = async (req, res) => {
  const { id } = req.params;
  if (!validPositiveId(id)) {
    return res.status(400).json({ message: "Invalid issue ID" });
  }
  try {
    const issueCheck = await pool.query(req.user.role==="admin"?"SELECT id FROM issues WHERE id=$1":"SELECT id FROM issues WHERE id=$1 AND moderation_status='visible'", [id]);
    if (issueCheck.rows.length === 0) {
      return res.status(404).json({ message: "Issue not found" });
    }

    const result = await pool.query(
      `SELECT h.id,h.issue_id,h.status,h.changed_by,h.note,h.changed_at
       FROM issue_status_history h JOIN issues i ON i.id=h.issue_id
       WHERE h.issue_id=$1 AND ($2::boolean OR i.moderation_status='visible') ORDER BY h.changed_at ASC,h.id ASC`,
      [id,req.user.role==="admin"]
    );
    return res.status(200).json(result.rows);
  } catch (error) {
    console.error("Get issue history error:", error);
    return res.status(500).json({ message: "Server error" });
  }
};

module.exports = {
  getAllIssues,
  getIssueById,
  createIssue,
  updateIssue,
  deleteIssue,
  getIssueHistory,
};
