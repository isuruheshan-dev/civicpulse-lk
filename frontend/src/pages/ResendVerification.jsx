import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { authPost } from '../lib/authApi';
import AuthLayout from '../components/AuthLayout';

export default function ResendVerification() {
  const location = useLocation();
  const [email, setEmail] = useState(location.state?.email || '');
  const [message, setMessage] = useState(location.state?.registered
    ? 'Account created! Check your email for the verification link.'
    : location.state?.deliveryFailed ? 'Account created, but the email could not be delivered. Check your mail configuration before retrying.' : '');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  async function submit(e) {
    e.preventDefault(); setLoading(true); setError(''); setMessage('');
    try { const data = await authPost('resend-verification', { email }); setMessage(data.message); }
    catch (err) { setError(err.message); }
    finally { setLoading(false); }
  }
  return <AuthLayout mode="resend">
    <h1>Verify Your Email</h1><p className="cp-auth-sub">Request a verification link for your account. Check your inbox and Spam/Junk folder.</p>
    {message && <p role="status" className="cp-auth-alert cp-auth-ok">{message}</p>}
    {error && <p role="alert" className="cp-auth-alert cp-auth-error">{error}</p>}
    <form className="cp-auth-form" onSubmit={submit}>
      <div><label htmlFor="verification-email">Email</label><input id="verification-email" type="email" autoComplete="email" value={email} onChange={e => setEmail(e.target.value)} required /></div>
      <button type="submit" className="cp-auth-primary" disabled={loading}>{loading ? 'Sending...' : 'Resend Verification Email'}</button>
    </form><div className="cp-auth-links"><Link to="/login">Back to login</Link></div>
  </AuthLayout>;
}
