// Full replacement for the register/login controller used in the Ban Appeals update.
// Preserves JWT shape, roles, ban checks, and citizen-only self-registration.
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const pool = require('../db');
const { normalizeEmail, validEmail, validName, validPassword, createActionToken } = require('../services/authSecurity');
const { sendVerificationEmail } = require('../services/mailService');

const register = async (req, res) => {
  const { full_name, email, password, confirm_password } = req.body || {};
  const cleanEmail = normalizeEmail(email);
  if (!validName(full_name)) return res.status(400).json({ message: 'Full name must be 2–100 characters' });
  if (!validEmail(cleanEmail)) return res.status(400).json({ message: 'Enter a valid email address' });
  if (!validPassword(password)) return res.status(400).json({ message: 'Password must be at least 12 characters and at most 72 UTF-8 bytes' });
  if (password !== confirm_password) return res.status(400).json({ message: 'Passwords do not match' });

  let client;
  try {
    const passwordHash = await bcrypt.hash(password, 12);
    client = await pool.connect();
    await client.query('BEGIN');
    const result = await client.query(
      `INSERT INTO users (full_name, email, password_hash, role, email_verified_at)
       VALUES ($1, $2, $3, 'citizen', NULL)
       RETURNING id, email`,
      [full_name.trim(), cleanEmail, passwordHash]
    );
    const raw = await createActionToken(client, result.rows[0].id, 'verify_email', 24 * 60);
    await client.query('COMMIT');
    client.release(); client = null;

    try {
      await sendVerificationEmail(cleanEmail, raw);
    } catch (mailError) {
      console.error('Verification delivery failed:', mailError.message);
      return res.status(503).json({
        code: 'VERIFICATION_DELIVERY_FAILED',
        message: 'Account created, but email delivery failed. Use Resend verification after email service is configured.'
      });
    }
    return res.status(201).json({ message: 'Account created. Check your email to verify your address before logging in.' });
  } catch (error) {
    try { if (client) await client.query('ROLLBACK'); } catch (e) { console.error('Register rollback:', e); }
    if (error.code === '23505') return res.status(409).json({ code: 'EMAIL_EXISTS', message: 'This email is already registered. Please log in or reset your password.' });
    console.error('Registration error:', error);
    return res.status(500).json({ message: 'Unable to register right now' });
  } finally {
    if (client) client.release();
  }
};

const login = async (req, res) => {
  const { email, password } = req.body || {};
  const cleanEmail = normalizeEmail(email);
  if (!validEmail(cleanEmail) || typeof password !== 'string' || password.length === 0 || Buffer.byteLength(password, 'utf8') > 256) {
    return res.status(400).json({ message: 'Please enter a valid email and password' });
  }
  try {
    const result = await pool.query(
      `SELECT id, full_name, email, role, password_hash, is_banned,
              email_verified_at, session_version
       FROM users WHERE email = $1`, [cleanEmail]
    );
    const user = result.rows[0];
    // Compare a dummy hash if no user, reducing a simple account-existence timing signal.
    const dummyHash = '$2b$12$vV3GygAm6jLQLDZXUwsS3.Gn2JKtp1dpCM6bVkLYsw7uHP9EpsAvO';
    const valid = await bcrypt.compare(password, user?.password_hash || dummyHash);
    if (!user || !valid) return res.status(401).json({ message: 'Invalid email or password' });
    if (user.is_banned) return res.status(403).json({ code: 'ACCOUNT_BANNED', message: 'This account is banned. You can submit an appeal for admin review.' });
    if (!user.email_verified_at) return res.status(403).json({ code: 'EMAIL_NOT_VERIFIED', message: 'Please verify your email before logging in.' });
    const token = jwt.sign(
      { id: user.id, role: user.role, session_version: user.session_version },
      process.env.JWT_SECRET,
      { expiresIn: '1h', algorithm: 'HS256' }
    );
    return res.status(200).json({
      message: 'Login successful', token,
      user: { id: user.id, full_name: user.full_name, email: user.email, role: user.role }
    });
  } catch (error) {
    console.error('Login error:', error);
    return res.status(500).json({ message: 'Unable to log in right now' });
  }
};
// Sign out all sessions for this account. An already revoked token cannot revoke a newer one.
const logout = async (req,res) => {
  try {
    await pool.query('UPDATE users SET session_version=session_version+1 WHERE id=$1 AND session_version=$2',[req.user.id,req.user.session_version]);
    return res.json({message:'Signed out of all sessions'});
  } catch(e) { console.error('Sign-out failed:',e.code||e.name); return res.status(503).json({message:'Could not revoke sessions'}); }
};
const me = async(req,res)=>{
  try {
    const {rows}=await pool.query('SELECT id,full_name,email,role FROM users WHERE id=$1',[req.user.id]);
    if(!rows[0])return res.status(401).json({message:'Account no longer exists'});
    return res.json({user:rows[0]});
  }catch(e){console.error('Session check failed:',e.code||e.name);return res.status(503).json({message:'Session check unavailable'});}
};
module.exports = { register, login, logout, me };
