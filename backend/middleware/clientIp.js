const { isIP } = require('node:net');

// Railway's public HTTP edge overwrites X-Real-IP. Select this mode ONLY on
// an isolated public-edge-only service with no direct/TCP/private ingress.
// Do not infer trust from caller-controlled headers, hostnames or undocumented CIDRs.
function getIpSource(env = process.env) {
  const source = env.RATE_LIMIT_IP_SOURCE || 'express';
  if (!['express', 'railway-edge'].includes(source)) throw Error('Invalid RATE_LIMIT_IP_SOURCE');
  if (source === 'railway-edge' && (env.NODE_ENV !== 'production' || Number(env.TRUST_PROXY_HOPS || 0) !== 0)) {
    throw Error('railway-edge requires production with TRUST_PROXY_HOPS=0');
  }
  return source;
}

function railwayEdgeIp(req) {
  const header = req.headers?.['x-real-ip'];
  // Reject multiple addresses, ports, invalid input and zone identifiers.
  if (typeof header === 'string' && !header.includes('%') && isIP(header)) return header;
  // Unexpected/missing edge headers share one conservative quota, not arbitrary user-selected keys.
  return null;
}

function railwayEdgeKey(req, ipKeyGenerator) {
  const ip = railwayEdgeIp(req);
  return ip ? ipKeyGenerator(ip) : 'missing-edge-client-ip';
}

module.exports = { getIpSource, railwayEdgeIp, railwayEdgeKey };
