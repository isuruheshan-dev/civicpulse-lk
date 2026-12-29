import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { authPost } from '../lib/authApi';
import AuthLayout, { AuthTabs } from '../components/AuthLayout';

export default function Login() {
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [visible, setVisible] = useState(false);
  const [error, setError] = useState('');
  const [sessionNotice]=useState(()=>sessionStorage.getItem('civicpulse-session-notice')||'');
  const [code, setCode] = useState('');
  const [loading, setLoading] = useState(false);

  async function submit(event) {
    event.preventDefault(); sessionStorage.removeItem('civicpulse-session-notice'); setError(''); setCode(''); setLoading(true);
    try {
      const data = await authPost('login', { email, password });
      localStorage.setItem('token', data.token);
      localStorage.setItem('user', JSON.stringify(data.user));
      // Roles remain enforced by backend; this is only a convenient landing page.
      navigate('/dashboard', { replace: true });
    } catch (err) { setError(err.message); setCode(err.code || ''); }
    finally { setLoading(false); }
  }

  return (
    <AuthLayout mode="login">
      <h1>Welcome Back</h1><p className="cp-auth-sub">Log in to CivicPulse LK</p>
      <AuthTabs mode="login" />
      {sessionNotice&&!error&&<div className="cp-auth-alert" role="status">{sessionNotice}</div>}
      {error && <div className="cp-auth-alert cp-auth-error" role="alert">{error}
        {code === 'ACCOUNT_BANNED' && <p><Link to="/appeal">Submit a ban appeal</Link></p>}
        {code === 'EMAIL_NOT_VERIFIED' && <p><Link to="/resend-verification">Resend verification email</Link></p>}
      </div>}
      <form className="cp-auth-form" onSubmit={submit}>
        <div><label htmlFor="login-email">Email</label>
          <input type="email" id="login-email" autoComplete="username" required value={email} onChange={e => setEmail(e.target.value)} placeholder="Your email" /></div>
        <div><label htmlFor="login-password">Password</label>
          <div className="cp-auth-password">
            <input id="login-password" type={visible ? 'text' : 'password'} autoComplete="current-password" required value={password} onChange={e => setPassword(e.target.value)} placeholder="Your password" />
            <button type="button" className="cp-auth-toggle" onClick={() => setVisible(!visible)}>{visible ? 'Hide' : 'Show'}</button>
          </div>
        </div>
        <div className="cp-auth-aux"><span></span><Link to="/forgot-password">Forgot password?</Link></div>
        <button className="cp-auth-primary" type="submit" disabled={loading}>{loading ? 'Logging in...' : 'Log In'}</button>
      </form>
      <div className="cp-auth-links"><span>Don't have an account? <Link to="/register">Register</Link></span>
        <span><Link to="/appeal">Account banned? Submit an appeal</Link></span></div>
    </AuthLayout>
  );
}
