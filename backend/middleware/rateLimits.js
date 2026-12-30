const { rateLimit, ipKeyGenerator } = require('express-rate-limit');
const { getIpSource, railwayEdgeKey } = require('./clientIp');
const ipSource = getIpSource();
const crypto = require('node:crypto');
const pool = require('../db');
const { normalizeEmail, validEmail } = require('../services/authSecurity');

// Shared, atomic counters across backend instances. Default local development store is in-memory.
class PgRateStore {
  constructor(prefix) { this.prefix = prefix; this.localKeys = false; }
  init(options) { this.windowMs = options.windowMs; }
  key(key) { return this.prefix + ':' + key; }
  async increment(key) {
    const row = (await pool.query(`INSERT INTO api_rate_limits(key,hits,expires_at)
      VALUES ($1,1,clock_timestamp()+$2::bigint*interval '1 millisecond')
      ON CONFLICT(key) DO UPDATE SET
        hits=CASE WHEN api_rate_limits.expires_at<=clock_timestamp() THEN 1 ELSE api_rate_limits.hits+1 END,
        expires_at=CASE WHEN api_rate_limits.expires_at<=clock_timestamp() THEN EXCLUDED.expires_at ELSE api_rate_limits.expires_at END
      RETURNING hits,expires_at`, [this.key(key),this.windowMs])).rows[0];
    return { totalHits: Number(row.hits), resetTime: new Date(row.expires_at) };
  }
  async decrement(key) { await pool.query('UPDATE api_rate_limits SET hits=GREATEST(hits-1,0) WHERE key=$1',[this.key(key)]); }
  async resetKey(key) { await pool.query('DELETE FROM api_rate_limits WHERE key=$1',[this.key(key)]); }
}
const common = { windowMs: 15*60*1000, standardHeaders:'draft-7', legacyHeaders:false,
  message:{message:'Too many attempts. Try again later.'} };
function limiter(prefix,limit,options={}) {
  const shared=process.env.NODE_ENV==='production'||process.env.RATE_LIMIT_STORE==='postgres';
  // Keep explicit account-key generators intact; only replace the implicit IP key.
  const ipOptions = ipSource === 'railway-edge' && !options.keyGenerator
    ? { keyGenerator: req => railwayEdgeKey(req, ipKeyGenerator) } : {};
  return rateLimit({...common,limit,...ipOptions,...options,...(shared?{store:new PgRateStore(prefix)}:{})});
}
function accountLimiter(prefix,limit) {
  return limiter(prefix,limit,{
    skip:req=>!validEmail(normalizeEmail(req.body?.email)),
    keyGenerator:req=>crypto.createHash('sha256').update(normalizeEmail(req.body?.email)).digest('hex')
  });
}
module.exports={limiter,accountLimiter,PgRateStore};
