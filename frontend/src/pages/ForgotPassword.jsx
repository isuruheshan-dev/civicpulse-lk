import { useState } from 'react';
import { Link } from 'react-router-dom';
import { authPost } from '../lib/authApi';
import AuthLayout from '../components/AuthLayout';

export default function ForgotPassword() {
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  async function submit(e) {
    e.preventDefault(); setLoading(true); setError(''); setMessage('');
    try { const data = await authPost('forgot-password', { email }); setMessage(data.message); }
    catch (err) { setError(err.message); }
    finally { setLoading(false); }
  }
  return <AuthLayout mode="forgot">
    <h1>Forgot Password?</h1><p className="cp-auth-sub">Enter your registered email to receive a password reset link.</p>
    {message && <p role="status" className="cp-auth-alert cp-auth-ok">{message}</p>}
    {error && <p role="alert" className="cp-auth-alert cp-auth-error">{error}</p>}
    <form className="cp-auth-form" onSubmit={submit}>
      <div><label htmlFor="forgot-email">Email</label><input id="forgot-email" type="email" autoComplete="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="your@email.com" required /></div>
      <button className="cp-auth-primary" type="submit" disabled={loading}>{loading ? 'Sending...' : 'Send Reset Link'}</button>
    </form><div className="cp-auth-links"><Link to="/login">Back to login</Link></div>
  </AuthLayout>;
}
