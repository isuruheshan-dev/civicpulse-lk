const jwt = require('jsonwebtoken');
const pool = require('../db');

const authenticateToken = async (req, res, next) => {
  const header = req.headers.authorization || '';
  const match = /^Bearer\s+(\S+)$/i.exec(header);
  if (!match) return res.status(401).json({ message: 'Access denied. A Bearer token is required' });
  let decoded;
  try {
    decoded = jwt.verify(match[1], process.env.JWT_SECRET, { algorithms: ['HS256'] });
  } catch (_) { return res.status(401).json({ message: 'Invalid or expired token' }); }
  const id = Number(decoded.id);
  if (!Number.isSafeInteger(id) || id <= 0) return res.status(401).json({ message: 'Invalid token payload' });
  try {
    const result = await pool.query(
      `SELECT id, role, is_banned, session_version, email_verified_at
       FROM users WHERE id = $1`, [id]
    );
    const user = result.rows[0];
    if (!user) return res.status(401).json({ message: 'Account no longer exists' });
    if (user.is_banned) return res.status(403).json({ code: 'ACCOUNT_BANNED', message: 'This account is banned. You may submit an appeal.' });
    if (!user.email_verified_at) return res.status(403).json({ code: 'EMAIL_NOT_VERIFIED', message: 'Verify your email to continue' });
    // Pre-upgrade JWTs have no version, and can only match session_version=0.
    if (Number(decoded.session_version ?? 0) !== Number(user.session_version)) {
      return res.status(401).json({ code: 'SESSION_REVOKED', message: 'Your session expired. Please log in again.' });
    }
    req.user = { id: user.id, role: user.role, session_version: Number(user.session_version) };
    return next();
  } catch (error) {
    console.error('Authentication database error:', error);
    return res.status(500).json({ message: 'Authentication service unavailable' });
  }
};

const authorizeRoles = (...allowedRoles) => (req, res, next) => {
  if (!req.user) return res.status(401).json({ message: 'Authentication required' });
  if (!allowedRoles.includes(req.user.role)) return res.status(403).json({ message: 'You do not have permission to perform this action' });
  return next();
};
module.exports = { authenticateToken, authorizeRoles };
