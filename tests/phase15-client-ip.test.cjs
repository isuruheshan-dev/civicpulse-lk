const { test } = require('node:test');
const assert = require('node:assert/strict');
const { getIpSource, railwayEdgeIp, railwayEdgeKey } = require('../backend/middleware/clientIp');

test('default is provider-neutral Express IP handling', () => {
  assert.equal(getIpSource({}), 'express');
  assert.equal(getIpSource({ NODE_ENV: 'development' }), 'express');
});
test('Railway mode is explicit, production only, and rejects nonzero trust proxy hops', () => {
  assert.equal(getIpSource({ NODE_ENV: 'production', RATE_LIMIT_IP_SOURCE: 'railway-edge', TRUST_PROXY_HOPS: '0' }), 'railway-edge');
  for (const env of [
    { NODE_ENV: 'development', RATE_LIMIT_IP_SOURCE: 'railway-edge' },
    { NODE_ENV: 'production', RATE_LIMIT_IP_SOURCE: 'railway-edge', TRUST_PROXY_HOPS: '1' },
    { RATE_LIMIT_IP_SOURCE: 'anything' },
  ]) assert.throws(() => getIpSource(env));
});
test('single validated edge IP is used, never caller-set Forwarded or X-Forwarded-For', () => {
  const req = { headers: { 'x-real-ip': '203.0.113.10', 'x-forwarded-for': '192.0.2.1', forwarded: 'for=192.0.2.2' }, ip: '100.64.1.2' };
  assert.equal(railwayEdgeIp(req), '203.0.113.10');
  assert.equal(railwayEdgeIp({...req,headers:{...req.headers,'x-forwarded-for':'192.0.2.99'}}), '203.0.113.10');
});
test('reject malformed, multiple, missing and port-qualified IP values into shared quota', () => {
  for(const value of [undefined, '', 'not-an-ip', '203.0.113.2, 203.0.113.3','203.0.113.2:1234','fe80::1%eth0',['203.0.113.2','203.0.113.3']]) {
    const req={headers:{'x-real-ip':value,'x-forwarded-for':'192.0.2.1'},ip:'100.64.0.1'};
    assert.equal(railwayEdgeIp(req),null);
    assert.equal(railwayEdgeKey(req,()=>{throw Error('unexpected IP')}),'missing-edge-client-ip');
  }
});
test('IPv4 and IPv6 are handed to the library IP normalizer; different IPv4 clients stay distinct',()=>{
  const observed=[];
  const normalize=ip=>{observed.push(ip); return 'normalized:'+ip;};
  const key=ip=>railwayEdgeKey({headers:{'x-real-ip':ip}},normalize);
  assert.notEqual(key('203.0.113.2'), key('203.0.113.3'));
  assert.equal(key('2001:db8:1::2'),'normalized:2001:db8:1::2');
  assert.deepEqual(observed,['203.0.113.2','203.0.113.3','2001:db8:1::2']);
});

test('Railway mode retains the shared store and account-specific limiters', t => {
  const Module = require('node:module');
  const originalLoad = Module._load;
  const originalEnv = {...process.env};
  Object.assign(process.env, {NODE_ENV:'production',RATE_LIMIT_IP_SOURCE:'railway-edge',TRUST_PROXY_HOPS:'0'});
  const path=require.resolve('../backend/middleware/rateLimits');
  t.after(()=>{
    delete require.cache[path];
    for(const key of ['NODE_ENV','RATE_LIMIT_IP_SOURCE','TRUST_PROXY_HOPS']){
      if(originalEnv[key]===undefined) delete process.env[key]; else process.env[key]=originalEnv[key];
    }
  });
  // This tests the adapter wiring without a database or external dependency.
  t.mock.method(Module,'_load',function(request,...args){
    if(request==='express-rate-limit') return {rateLimit:options=>options,ipKeyGenerator:ip=>'normalized:'+ip};
    if(request==='../db' && args[0]?.filename===path) return {};
    return originalLoad.call(this,request,...args);
  });
  const {limiter,accountLimiter,PgRateStore}=require(path);
  const ipLimit=limiter('login-ip',15);
  assert.ok(ipLimit.store instanceof PgRateStore);
  assert.equal(ipLimit.limit,15);
  assert.equal(ipLimit.keyGenerator({headers:{'x-real-ip':'203.0.113.10'}}),'normalized:203.0.113.10');
  const accountLimit=accountLimiter('login-account',10);
  const request={body:{email:' TEST@example.test '},headers:{'x-real-ip':'203.0.113.10'}};
  assert.ok(accountLimit.store instanceof PgRateStore);
  assert.equal(accountLimit.skip(request),false);
  assert.equal(accountLimit.keyGenerator(request),accountLimit.keyGenerator({body:{email:'test@example.test'},headers:{'x-real-ip':'203.0.113.11'}}));
  assert.match(accountLimit.keyGenerator(request),/^[0-9a-f]{64}$/);
});
