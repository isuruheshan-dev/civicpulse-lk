function config() {
  const { SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, SMTP_FROM } = process.env;
  if (![SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, SMTP_FROM].every(Boolean)) {
    throw new Error('SMTP configuration is missing; check backend/.env');
  }
  return {
    host: SMTP_HOST,
    port: Number(SMTP_PORT),
    secure: Number(SMTP_PORT) === 465,
    requireTLS: Number(SMTP_PORT) !== 465,
    auth: { user: SMTP_USER, pass: SMTP_PASS },
  };
}

function linkFor(path, token) {
  const origin = process.env.FRONTEND_URL || 'http://localhost:5173';
  const url = new URL(path, origin);
  url.searchParams.set('token', token);
  return url.toString();
}

// Fixed HTTPS endpoint: never allow an environment value to redirect credentials elsewhere.
async function sendBrevoMail(to, subject, body) {
  const { BREVO_API_KEY, BREVO_FROM_EMAIL, BREVO_FROM_NAME } = process.env;
  if (!BREVO_API_KEY || !BREVO_FROM_EMAIL) {
    throw new Error('Brevo email configuration is missing');
  }
  let response;
  try {
    response = await fetch('https://api.brevo.com/v3/smtp/email', {
      method: 'POST',
      headers: { 'api-key': BREVO_API_KEY, 'content-type': 'application/json', accept: 'application/json' },
      body: JSON.stringify({
        sender: { email: BREVO_FROM_EMAIL, name: BREVO_FROM_NAME || 'CivicPulse LK' },
        to: [{ email: to }],
        subject,
        textContent: body,
      }),
      redirect: 'error',
      signal: AbortSignal.timeout(15000),
    });
  } catch (_) {
    // Network errors may contain sensitive request details. Do not propagate them.
    throw new Error('Email API connection failed');
  }
  if (response.body) await response.body.cancel().catch(() => {});
  // Never log provider response bodies, recipient details, API keys or action tokens.
  if (!response.ok) throw new Error('Email API returned HTTP ' + response.status);
}

async function sendMail(to, subject, body) {
  const provider = (process.env.EMAIL_PROVIDER || 'smtp').trim().toLowerCase();
  if (provider === 'brevo') return sendBrevoMail(to, subject, body);
  if (provider !== 'smtp') throw new Error('Unsupported EMAIL_PROVIDER');
  const nodemailer = require('nodemailer');
  const transporter = nodemailer.createTransport({...config(), connectionTimeout:10000, greetingTimeout:10000, socketTimeout:15000});
  await transporter.sendMail({
    from: process.env.SMTP_FROM, to, subject,
    text: body,
  });
}

async function sendVerificationEmail(email, token) {
  const link = linkFor('/verify-email', token);
  return sendMail(
    email,
    'Verify your CivicPulse LK email',
    `Welcome to CivicPulse LK!\n\nConfirm your email by opening this link:\n${link}\n\nThe link expires in 24 hours and can be used once. If you did not register, ignore this message.\n`
  );
}

async function sendPasswordResetEmail(email, token) {
  const link = linkFor('/reset-password', token);
  return sendMail(
    email,
    'Reset your CivicPulse LK password',
    `We received a request to reset your CivicPulse LK password.\n\nReset it using this link:\n${link}\n\nThe link expires in 30 minutes and can be used once. If you did not request a reset, ignore this message.\n`
  );
}
async function sendCompletionEmail(email, issueId) {
  const link = new URL('/completions', process.env.FRONTEND_URL || 'http://localhost:5173');
  return sendMail(email, 'CivicPulse LK: Please review your reported issue', `Work on report #${issueId} has been submitted for verification. Sign in to review the evidence and tell us whether the issue is fixed within seven days.\n${link}\nYour response helps the administrator review the work. No password or payment is requested by email.`);
}
module.exports = { sendVerificationEmail, sendPasswordResetEmail, sendCompletionEmail };
