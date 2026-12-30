// Coalesce concurrent health probes and briefly cache the result to bound database load.
function createHealthCheck(pool, { ttlMs = 5000, now = Date.now } = {}) {
  let expiresAt = 0, ready = false, inFlight = null;
  return async function checkHealth() {
    if (now() < expiresAt) return ready;
    if (!inFlight) {
      inFlight = Promise.resolve()
        .then(() => pool.query({ text: 'SELECT 1', query_timeout: 3500 }))
        .then(() => true, () => false)
        .then(result => {
          ready = result;
          expiresAt = now() + ttlMs;
          return result;
        })
        .finally(() => { inFlight = null; });
    }
    return inFlight;
  };
}
module.exports = { createHealthCheck };
