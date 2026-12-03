import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { authPost, byteLength } from '../lib/authApi';
import AuthLayout from '../components/AuthLayout';

export default function ResetPassword() {
  const [params] = useSearchParams();
  const token = params.get('token');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [show, setShow] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  async function submit(e) {
    e.preventDefault(); setError('');
    if (password.length < 12 || byteLength(password) > 72) return setError('Use at least 12 characters and no more than 72 UTF-8 bytes.');
    if (password !== confirm) return setError('Passwords do not match.');
    setLoading(true);
    try {
      const data = await authPost('reset-password', { token, password, confirm_password: confirm });
      setMessage(data.message); setPassword(''); setConfirm('');
      window.history.replaceState(null, '', '/reset-password');
    } catch (err) { setError(err.message); }
    finally { setLoading(false); }
  }
  return <AuthLayout mode="reset">
    <h1>Reset Password</h1><p className="cp-auth-sub">Choose a new password for your CivicPulse account.</p>
    {error && <p role="alert" className="cp-auth-alert cp-auth-error">{error}</p>}
    {message && <p role="status" className="cp-auth-alert cp-auth-ok">{message}</p>}
    {!token && !message && <p className="cp-auth-alert cp-auth-error">This reset link is missing or invalid. Request another link.</p>}
    {token && !message && <form onSubmit={submit} className="cp-auth-form">
      <div><label htmlFor="new-pass">New password</label>
        <div className="cp-auth-password"><input id="new-pass" autoComplete="new-password" type={show ? 'text' : 'password'} value={password} onChange={e => setPassword(e.target.value)} required />
          <button type="button" className="cp-auth-toggle" onClick={() => setShow(!show)}>{show ? 'Hide' : 'Show'}</button></div>
      </div>
      <div><label htmlFor="confirm-pass">Confirm new password</label>
        <input id="confirm-pass" autoComplete="new-password" type={show ? 'text' : 'password'} value={confirm} onChange={e => setConfirm(e.target.value)} required />
      </div>
      <p className="cp-auth-note">Your old login sessions will be invalidated. Resetting does not remove any account ban.</p>
      <button className="cp-auth-primary" type="submit" disabled={loading}>{loading ? 'Updating...' : 'Reset Password'}</button>
    </form>}
    <div className="cp-auth-links"><Link to="/login">Back to login</Link><Link to="/forgot-password">Request another reset link</Link></div>
  </AuthLayout>;
}
