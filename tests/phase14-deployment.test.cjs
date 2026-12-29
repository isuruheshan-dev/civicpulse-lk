const { test } = require('node:test');
const assert = require('node:assert/strict');
const { sendVerificationEmail, sendPasswordResetEmail, sendCompletionEmail } = require('../backend/services/mailService');

const keys = ['EMAIL_PROVIDER', 'BREVO_API_KEY', 'BREVO_FROM_EMAIL', 'BREVO_FROM_NAME', 'FRONTEND_URL'];
function configure(t, overrides = {}) {
  const saved = Object.fromEntries(keys.map(key => [key, process.env[key]]));
  Object.assign(process.env, {
    EMAIL_PROVIDER: 'brevo', BREVO_API_KEY: 'test-key-not-real',
    BREVO_FROM_EMAIL: 'sender@example.test', BREVO_FROM_NAME: 'CivicPulse LK',
    FRONTEND_URL: 'https://demo.example.test', ...overrides
  });
  t.after(() => {
    for (const [key, value] of Object.entries(saved)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  });
}

test('HTTPS email provider sends verification, reset and completion messages', async t => {
  configure(t);
  const requests = [];
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    requests.push({ url, options, payload: JSON.parse(options.body) });
    return new Response(JSON.stringify({ messageId: 'test-id' }), { status: 201 });
  });
  const recipient = 'citizen@example.test';
  await sendVerificationEmail(recipient, 'verification token/?');
  await sendPasswordResetEmail(recipient, 'reset token/?');
  await sendCompletionEmail(recipient, 42);
  assert.equal(requests.length, 3);
  for (const request of requests) {
    assert.equal(request.url, 'https://api.brevo.com/v3/smtp/email');
    assert.equal(request.options.method, 'POST');
    assert.equal(request.options.redirect, 'error');
    assert.equal(request.options.headers['api-key'], 'test-key-not-real');
    assert.ok(request.options.signal instanceof AbortSignal);
    assert.deepEqual(request.payload.sender, { email: 'sender@example.test', name: 'CivicPulse LK' });
    assert.deepEqual(request.payload.to, [{ email: recipient }]);
    assert.ok(request.payload.subject);
    assert.ok(!request.payload.textContent.includes('test-key-not-real'));
  }
  const urls = requests.map(r => new URL(r.payload.textContent.match(/https:\/\/[^\s]+/)[0]));
  assert.deepEqual(urls.map(url => url.pathname), ['/verify-email', '/reset-password', '/completions']);
  assert.equal(urls[0].searchParams.get('token'), 'verification token/?');
  assert.equal(urls[1].searchParams.get('token'), 'reset token/?');
  assert.ok(!urls[2].searchParams.has('token'));
  assert.match(requests[2].payload.textContent, /#42/);
});

test('missing Brevo credentials and unknown providers fail without sending', async t => {
  configure(t, { BREVO_API_KEY: '' });
  const fetchMock = t.mock.method(globalThis, 'fetch', async () => { throw Error('unexpected request'); });
  await assert.rejects(sendVerificationEmail('citizen@example.test', 'token'), /configuration is missing/);
  process.env.EMAIL_PROVIDER = 'unknown';
  await assert.rejects(sendVerificationEmail('citizen@example.test', 'token'), /Unsupported EMAIL_PROVIDER/);
  assert.equal(fetchMock.mock.callCount(), 0);
});

test('provider failures expose only safe error messages', async t => {
  configure(t);
  const fetchMock = t.mock.method(globalThis, 'fetch', async () => {
    return new Response('private token and provider details', { status: 401 });
  });
  await assert.rejects(sendPasswordResetEmail('citizen@example.test', 'secret-token'), { message: 'Email API returned HTTP 401' });
  fetchMock.mock.mockImplementation(async () => { throw Error('private transport context'); });
  await assert.rejects(sendPasswordResetEmail('citizen@example.test', 'secret-token'), { message: 'Email API connection failed' });
});

test('localhost still defaults to SMTP with the original TLS settings', async t => {
  configure(t);
  delete process.env.EMAIL_PROVIDER;
  const smtp = {
    SMTP_HOST: 'smtp.example.test', SMTP_PORT: '465', SMTP_USER: 'sender@example.test',
    SMTP_PASS: 'test-password-not-real', SMTP_FROM: 'sender@example.test',
  };
  const saved = Object.fromEntries(Object.keys(smtp).map(key => [key, process.env[key]]));
  Object.assign(process.env, smtp);
  t.after(() => {
    for (const [key, value] of Object.entries(saved)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  });
  const Module = require('node:module');
  const originalLoad = Module._load;
  const transports = [], messages = [];
  // Stub the SMTP adapter without contacting a real mail server.
  t.mock.method(Module, '_load', function (request, ...args) {
    if (request === 'nodemailer') return {
      createTransport(options) {
        transports.push(options);
        return { async sendMail(message) { messages.push(message); } };
      }
    };
    return originalLoad.call(this, request, ...args);
  });
  const fetchMock = t.mock.method(globalThis, 'fetch', async () => { throw Error('unexpected HTTPS request'); });
  await sendVerificationEmail('citizen@example.test', 'login-token');
  process.env.SMTP_PORT = '587';
  await sendPasswordResetEmail('citizen@example.test', 'reset-token');
  assert.equal(fetchMock.mock.callCount(), 0);
  assert.equal(transports[0].host, smtp.SMTP_HOST);
  assert.equal(transports[0].port, 465);
  assert.equal(transports[0].secure, true);
  assert.equal(transports[1].port, 587);
  assert.equal(transports[1].requireTLS, true);
  assert.equal(messages[0].from, smtp.SMTP_FROM);
  assert.match(messages[0].text, /verify-email/);
  assert.match(messages[1].text, /reset-password/);
});

test('health probes share a bounded database check and recover after failures', async () => {
  const { createHealthCheck } = require('../backend/services/healthCheck');
  let clock = 100, calls = 0, fail = false;
  const pool = { async query(query) {
    calls++;
    assert.equal(query.text, 'SELECT 1');
    assert.equal(query.query_timeout, 3500);
    if (fail) throw new Error('private connection error');
  }};
  const check = createHealthCheck(pool, { now: () => clock });
  assert.deepEqual(await Promise.all(Array.from({length: 50}, () => check())), Array(50).fill(true));
  assert.equal(calls, 1);
  assert.equal(await check(), true);
  clock += 5001;
  fail = true;
  assert.equal(await check(), false);
  assert.equal(await check(), false);
  assert.equal(calls, 2);
  clock += 5001;
  fail = false;
  assert.equal(await check(), true);
  assert.equal(calls, 3);
});
