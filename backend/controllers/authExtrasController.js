const bcrypt = require('bcryptjs');
const pool = require('../db');
const {
  normalizeEmail, validEmail, validPassword, hashToken, validTokenFormat, createActionToken,
} = require('../services/authSecurity');
const { sendVerificationEmail, sendPasswordResetEmail } = require('../services/mailService');

const genericEmailMessage = 'If this address is eligible, an email will arrive with the next steps.';

const verifyEmail = async (req, res) => {
  const token = req.body?.token;
  if (!validTokenFormat(token)) return res.status(400).json({ message: 'Invalid verification link' });
  let client;
  try {
    client = await pool.connect();
    await client.query('BEGIN');
    const found = await client.query(
      `SELECT user_id FROM auth_action_tokens WHERE token_hash = $1 AND purpose = 'verify_email'`,
      [hashToken(token)]
    );
    if (!found.rowCount) { await client.query('ROLLBACK'); return res.status(400).json({ message: 'Link invalid or expired. Request a new verification email.' }); }
    // Lock user before token to serialize with resend and password reset.
    await client.query('SELECT id FROM users WHERE id = $1 FOR UPDATE', [found.rows[0].user_id]);
    const valid = await client.query(
      `SELECT id, user_id FROM auth_action_tokens
       WHERE token_hash = $1 AND purpose = 'verify_email' AND consumed_at IS NULL AND expires_at > NOW()
       FOR UPDATE`, [hashToken(token)]
    );
    if (!valid.rowCount) { await client.query('ROLLBACK'); return res.status(400).json({ message: 'Link invalid or expired. Request a new verification email.' }); }
    await client.query('UPDATE users SET email_verified_at = COALESCE(email_verified_at, NOW()) WHERE id = $1', [valid.rows[0].user_id]);
    await client.query('UPDATE auth_action_tokens SET consumed_at = NOW() WHERE id = $1', [valid.rows[0].id]);
    await client.query('COMMIT');
    return res.status(200).json({ message: 'Email verified! You can now log in.' });
  } catch (err) {
    try { if (client) await client.query('ROLLBACK'); } catch (_) {}
    console.error('Email verify error:', err);
    return res.status(500).json({ message: 'Unable to verify email' });
  } finally { if (client) client.release(); }
};

const resendVerification = async (req, res) => {
  const email = normalizeEmail(req.body?.email);
  if (!validEmail(email)) return res.status(400).json({ message: 'Enter a valid email address' });
  let client;
  try {
    client = await pool.connect();
    await client.query('BEGIN');
    const found = await client.query('SELECT id, email, email_verified_at FROM users WHERE email=$1 FOR UPDATE', [email]);
    const user = found.rows[0];
    if (!user || user.email_verified_at) {
      await client.query('COMMIT');
      return res.json({ message: genericEmailMessage });
    }
    const recent = await client.query(
      `SELECT 1 FROM auth_action_tokens WHERE user_id=$1 AND purpose='verify_email'
       AND created_at > NOW() - INTERVAL '60 seconds' LIMIT 1`, [user.id]
    );
    if (recent.rowCount) {
      await client.query('COMMIT');
      return res.json({ message: genericEmailMessage });
    }
    const raw = await createActionToken(client, user.id, 'verify_email', 1440);
    await client.query('COMMIT');
    client.release(); client = null;
    await sendVerificationEmail(user.email, raw);
    return res.json({ message: genericEmailMessage });
  } catch (err) {
    try { if (client) await client.query('ROLLBACK'); } catch (_) {}
    console.error('Resend verification failed:', err.message);
    return res.status(503).json({ message: 'Email service unavailable. Please retry later.' });
  } finally { if (client) client.release(); }
};

const forgotPassword = async (req, res) => {
  const email = normalizeEmail(req.body?.email);
  if (!validEmail(email)) return res.status(400).json({ message: 'Enter a valid email address' });
  let client;
  try {
    client = await pool.connect();
    await client.query('BEGIN');
    const found = await client.query('SELECT id, email FROM users WHERE email=$1 FOR UPDATE', [email]);
    const user = found.rows[0];
    if (!user) {
      await client.query('COMMIT');
      return res.json({ message: genericEmailMessage });
    }
    const recent = await client.query(
      `SELECT 1 FROM auth_action_tokens WHERE user_id=$1 AND purpose='reset_password'
       AND created_at > NOW() - INTERVAL '60 seconds' LIMIT 1`, [user.id]
    );
    if (recent.rowCount) {
      await client.query('COMMIT');
      return res.json({ message: genericEmailMessage });
    }
    const raw = await createActionToken(client, user.id, 'reset_password', 30);
    await client.query('COMMIT');
    client.release(); client = null;
    await sendPasswordResetEmail(user.email, raw);
    return res.json({ message: genericEmailMessage });
  } catch (err) {
    try { if (client) await client.query('ROLLBACK'); } catch (_) {}
    console.error('Forgot password failed:', err.message);
    // Do not disclose whether the submitted email exists.
    return res.json({ message: genericEmailMessage });
  } finally { if (client) client.release(); }
};

const resetPassword = async (req, res) => {
  const { token, password, confirm_password } = req.body || {};
  if (!validTokenFormat(token)) return res.status(400).json({ message: 'Invalid reset link' });
  if (!validPassword(password)) return res.status(400).json({ message: 'Password must be at least 12 characters and at most 72 UTF-8 bytes' });
  if (password !== confirm_password) return res.status(400).json({ message: 'Passwords do not match' });
  let client;
  try {
    const newHash = await bcrypt.hash(password, 12);
    client = await pool.connect();
    await client.query('BEGIN');
    const found = await client.query(
      `SELECT user_id FROM auth_action_tokens WHERE token_hash=$1 AND purpose='reset_password'`,
      [hashToken(token)]
    );
    if (!found.rowCount) { await client.query('ROLLBACK'); return res.status(400).json({ message: 'This reset link is invalid or expired.' }); }
    await client.query('SELECT id FROM users WHERE id=$1 FOR UPDATE', [found.rows[0].user_id]);
    const valid = await client.query(
      `SELECT id, user_id FROM auth_action_tokens WHERE token_hash=$1 AND purpose='reset_password'
       AND consumed_at IS NULL AND expires_at > NOW() FOR UPDATE`, [hashToken(token)]
    );
    if (!valid.rowCount) { await client.query('ROLLBACK'); return res.status(400).json({ message: 'This reset link is invalid or expired.' }); }
    await client.query(
      `UPDATE users SET password_hash=$1, session_version=session_version + 1 WHERE id=$2`,
      [newHash, valid.rows[0].user_id]
    );
    await client.query(
      `UPDATE auth_action_tokens SET consumed_at=NOW() WHERE user_id=$1 AND purpose='reset_password' AND consumed_at IS NULL`,
      [valid.rows[0].user_id]
    );
    await client.query('COMMIT');
    return res.status(200).json({ message: 'Password updated. Log in with your new password.' });
  } catch (err) {
    try { if (client) await client.query('ROLLBACK'); } catch (_) {}
    console.error('Reset password error:', err);
    return res.status(500).json({ message: 'Unable to reset password' });
  } finally { if (client) client.release(); }
};

module.exports = { verifyEmail, resendVerification, forgotPassword, resetPassword };
