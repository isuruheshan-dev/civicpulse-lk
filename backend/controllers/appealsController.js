const pool = require('../db');
const bcrypt = require('bcryptjs');
const {validEmail}=require('../services/authSecurity');
const dummyHash = '$2b$12$vV3GygAm6jLQLDZXUwsS3.Gn2JKtp1dpCM6bVkLYsw7uHP9EpsAvO';

const getCredentials = (body = {}) => {
  const input = body && typeof body === 'object' ? body : {};
  return {
    email: typeof input.email === 'string' ? input.email.toLowerCase().trim() : '',
    password: typeof input.password === 'string' ? input.password : '',
  };
};
const validId = (id) => /^[1-9]\d*$/.test(String(id)) && Number.isSafeInteger(Number(id));
const COOLDOWN_MS = 24 * 60 * 60 * 1000;

async function verifyCredentials(body, res) {
  const { email, password } = getCredentials(body);
  if (!validEmail(email) || !password || Buffer.byteLength(password, "utf8") > 256) {
    res.status(400).json({ message: 'Email and password are required' });
    return null;
  }
  const result = await pool.query(
    `SELECT id, role, is_banned, ban_reason, ban_version, session_version, password_hash
     FROM users WHERE email = $1`,
    [email]
  );
  const user = result.rows[0];
  const matches = await bcrypt.compare(password, user?.password_hash || dummyHash);
  if (!user || !matches) {
    res.status(401).json({ message: 'Invalid email or password' });
    return null;
  }
  return user;
}

// Public password-verified endpoint: a banned citizen cannot use JWT-authenticated routes.
const submitAppeal = async (req, res) => {
  const message = typeof req.body?.message === 'string' ? req.body.message.trim() : '';
  if (message.length < 50 || message.length > 2000) {
    return res.status(400).json({ message: 'Appeal must contain 50–2000 characters' });
  }

  let client;
  try {
    const user = await verifyCredentials(req.body, res);
    if (!user) return;
    if (user.role !== 'citizen' || !user.is_banned) {
      return res.status(409).json({ message: 'This account is not eligible to appeal a ban' });
    }

    client = await pool.connect();
    await client.query('BEGIN');
    // Lock user so a ban, unban or appeal review cannot change the ban during submission.
    const state = await client.query(
      `SELECT role, is_banned, ban_version, ban_reason, session_version
       FROM users WHERE id = $1 FOR UPDATE`,
      [user.id]
    );
    const current = state.rows[0];
    if (!current?.is_banned || current.role !== 'citizen' || current.session_version !== user.session_version) {
      await client.query('ROLLBACK');
      return res.status(409).json({ message: 'This account is no longer banned' });
    }

    // IMPORTANT: only look at appeals for THIS ban, not earlier ban incidents.
    const prior = await client.query(
      `SELECT status, (created_at > NOW() - INTERVAL '24 hours') AS recent
       FROM ban_appeals
       WHERE user_id = $1 AND ban_version = $2
       ORDER BY id DESC LIMIT 1`,
      [user.id, current.ban_version]
    );
    const last = prior.rows[0];
    if (last?.status === 'pending') {
      await client.query('ROLLBACK');
      return res.status(409).json({ message: 'You already have an appeal awaiting review for this ban' });
    }
    if (last?.recent) {
      await client.query('ROLLBACK');
      return res.status(429).json({ message: 'Please wait 24 hours before another appeal for this ban' });
    }

    const inserted = await client.query(
      `INSERT INTO ban_appeals (user_id, ban_version, ban_reason_at_submission, message)
       VALUES ($1, $2, $3, $4)
       RETURNING id, ban_version, status, created_at`,
      [user.id, current.ban_version, current.ban_reason, message]
    );
    await client.query('COMMIT');
    return res.status(201).json({
      message: 'Your appeal for the current ban has been submitted for admin review.',
      appeal: inserted.rows[0],
    });
  } catch (error) {
    if (client) {
      try { await client.query('ROLLBACK'); } catch (e) { console.error('Rollback:', e); }
    }
    console.error('Submit appeal:', error);
    if (error.code === '23505') {
      return res.status(409).json({ message: 'An appeal is already pending for this ban' });
    }
    return res.status(500).json({ message: 'Server error' });
  } finally {
    if (client) client.release();
  }
};

const appealStatus = async (req, res) => {
  try {
    const user = await verifyCredentials(req.body, res);
    if (!user) return;

    // When banned, NEVER show an approved appeal from an earlier ban as the current one.
    const result = user.is_banned
      ? await pool.query(
          `SELECT id, ban_version, status, created_at, reviewed_at, admin_response,
                  ban_reason_at_submission
           FROM ban_appeals WHERE user_id = $1 AND ban_version = $2
           ORDER BY id DESC LIMIT 1`,
          [user.id, user.ban_version]
        )
      : await pool.query(
          `SELECT id, ban_version, status, created_at, reviewed_at, admin_response,
                  ban_reason_at_submission
           FROM ban_appeals WHERE user_id = $1 ORDER BY id DESC LIMIT 1`,
          [user.id]
        );

    const appeal = result.rows[0] || null;
    const nextAppealAt = appeal && appeal.status !== 'pending'
      ? new Date(new Date(appeal.created_at).getTime() + COOLDOWN_MS)
      : null;
    const canSubmit = Boolean(user.is_banned && (
      !appeal || (appeal.status !== 'pending' && nextAppealAt <= new Date())
    ));

    return res.status(200).json({
      is_banned: user.is_banned,
      ban_reason: user.is_banned ? user.ban_reason : null,
      ban_version: user.ban_version,
      appeal,
      can_submit: canSubmit,
      next_appeal_at: user.is_banned && !canSubmit && nextAppealAt && nextAppealAt > new Date()
        ? nextAppealAt.toISOString()
        : null,
    });
  } catch (error) {
    console.error('Appeal status:', error);
    return res.status(500).json({ message: 'Server error' });
  }
};

// Admin-only (authenticateToken and authorizeRoles('admin') in appealsRoutes).
const listAppeals = async (req, res) => {
  const status = String(req.query.status || 'pending');
  if (!['pending', 'approved', 'rejected', 'all'].includes(status)) {
    return res.status(400).json({ message: 'Invalid appeal filter' });
  }
  try {
    const result = await pool.query(
      `SELECT a.id, a.user_id, a.ban_version, a.ban_reason_at_submission,
              a.message, a.status, a.created_at, a.reviewed_at,
              a.reviewed_by, a.admin_response,
              u.full_name, u.email, u.is_banned, u.ban_version AS current_ban_version,
              (u.is_banned AND a.ban_version = u.ban_version) AS is_current_ban
       FROM ban_appeals a JOIN users u ON a.user_id = u.id
       WHERE ($1 = 'all' OR a.status = $1)
         AND ($1 <> 'pending' OR (u.is_banned AND a.ban_version = u.ban_version))
       ORDER BY a.created_at DESC, a.id DESC LIMIT 100`,
      [status]
    );
    return res.status(200).json(result.rows);
  } catch (error) {
    console.error('List appeals:', error);
    return res.status(500).json({ message: 'Server error' });
  }
};

const reviewAppeal = async (req, res) => {
  if (!validId(req.params.id)) return res.status(400).json({ message: 'Invalid appeal ID' });
  const decision = req.body?.decision;
  const reason = typeof req.body?.reason === 'string' ? req.body.reason.trim() : '';
  if (!['approve', 'reject'].includes(decision)) {
    return res.status(400).json({ message: 'Decision must be approve or reject' });
  }
  if (reason.length < 10 || reason.length > 500) {
    return res.status(400).json({ message: 'Admin response must contain 10–500 characters' });
  }

  let client;
  try {
    client = await pool.connect();
    await client.query('BEGIN');
    // Keep user -> appeal lock order consistent with submit and admin ban/unban.
    const lookup = await client.query('SELECT user_id FROM ban_appeals WHERE id = $1', [req.params.id]);
    if (!lookup.rows.length) {
      await client.query('ROLLBACK');
      return res.status(404).json({ message: 'Appeal not found' });
    }
    const userId = lookup.rows[0].user_id;
    const userResult = await client.query(
      'SELECT id, role, is_banned, ban_version FROM users WHERE id = $1 FOR UPDATE',
      [userId]
    );
    const user = userResult.rows[0];
    if (!user || user.role !== 'citizen') {
      await client.query('ROLLBACK');
      return res.status(409).json({ message: 'Appeal account is no longer eligible' });
    }
    const locked = await client.query(
      'SELECT id, user_id, ban_version, status FROM ban_appeals WHERE id = $1 FOR UPDATE',
      [req.params.id]
    );
    const appeal = locked.rows[0];
    if (!appeal || appeal.status !== 'pending') {
      await client.query('ROLLBACK');
      return res.status(409).json({ message: 'This appeal was already reviewed' });
    }
    // A delayed admin action on an OLD appeal must never unban a NEW ban.
    if (!user.is_banned || appeal.ban_version !== user.ban_version) {
      await client.query('ROLLBACK');
      return res.status(409).json({ message: 'This appeal belongs to an earlier ban and cannot change the current ban' });
    }

    const nextStatus = decision === 'approve' ? 'approved' : 'rejected';
    if (decision === 'approve') {
      await client.query(
        `UPDATE users
 SET is_banned = FALSE,
     ban_reason = NULL,
     banned_at = NULL,
     session_version = session_version + 1
 WHERE id = $1`,
        [userId]
      );
      await client.query(
        `INSERT INTO moderation_actions (admin_id, target_user_id, action, reason)
         VALUES ($1, $2, 'unban_user', $3)`,
        [req.user.id, userId, `Appeal #${req.params.id} accepted: ${reason}`]
      );
    }
    const updated = await client.query(
      `UPDATE ban_appeals SET status = $1, admin_response = $2,
              reviewed_by = $3, reviewed_at = NOW()
       WHERE id = $4 RETURNING id, user_id, ban_version, status, admin_response, reviewed_at`,
      [nextStatus, reason, req.user.id, req.params.id]
    );
    await client.query('COMMIT');
    return res.status(200).json({
      message: decision === 'approve'
        ? 'Appeal approved. Citizen is unbanned.'
        : 'Appeal rejected. The current ban remains active.',
      appeal: updated.rows[0],
    });
  } catch (error) {
    if (client) {
      try { await client.query('ROLLBACK'); } catch (e) { console.error('Rollback:', e); }
    }
    console.error('Review appeal:', error);
    return res.status(500).json({ message: 'Server error' });
  } finally {
    if (client) client.release();
  }
};

module.exports = { submitAppeal, appealStatus, listAppeals, reviewAppeal };
