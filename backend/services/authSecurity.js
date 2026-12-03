const crypto = require('node:crypto');

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const normalizeEmail = value => typeof value === 'string' ? value.trim().toLowerCase() : '';
const validEmail = email => email.length <= 254 && emailPattern.test(email);
const validName = name => typeof name === 'string' && name.trim().length >= 2 && name.trim().length <= 100;
const validPassword = password =>
  typeof password === 'string' && password.length >= 12 && Buffer.byteLength(password, 'utf8') <= 72;
const issueRandomToken = () => crypto.randomBytes(32).toString('hex');
const hashToken = token => crypto.createHash('sha256').update(token).digest('hex');
const validTokenFormat = token => typeof token === 'string' && /^[a-f0-9]{64}$/.test(token);

async function createActionToken(client, userId, purpose, ttlMinutes) {
  const raw = issueRandomToken();
  // Caller locks users row first, so concurrent resend/reset updates for same account serialize.
  await client.query(
    'DELETE FROM auth_action_tokens WHERE user_id = $1 AND purpose = $2',
    [userId, purpose]
  );
  await client.query(
    `INSERT INTO auth_action_tokens (user_id, purpose, token_hash, expires_at)
     VALUES ($1, $2, $3, NOW() + ($4 * INTERVAL '1 minute'))`,
    [userId, purpose, hashToken(raw), ttlMinutes]
  );
  return raw;
}

module.exports = {
  normalizeEmail, validEmail, validName, validPassword,
  issueRandomToken, hashToken, validTokenFormat, createActionToken
};
