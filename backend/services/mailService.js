const nodemailer = require('nodemailer');

function config() {
  const { SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, SMTP_FROM } = process.env;
  if (![SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, SMTP_FROM].every(Boolean)) {
    throw new Error('SMTP configuration is missing; check backend/.env');
  }
  return {
    host: SMTP_HOST,
    port: Number(SMTP_PORT),
    secure: Number(SMTP_PORT) === 465,
    auth: { user: SMTP_USER, pass: SMTP_PASS },
  };
}

function linkFor(path, token) {
  const origin = process.env.FRONTEND_URL || 'http://localhost:5173';
  const url = new URL(path, origin);
  url.searchParams.set('token', token);
  return url.toString();
}

async function sendMail(to, subject, body) {
  const transporter = nodemailer.createTransport(config());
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
module.exports = { sendVerificationEmail, sendPasswordResetEmail };
