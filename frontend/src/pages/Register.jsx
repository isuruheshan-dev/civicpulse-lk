import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { authPost, byteLength } from '../lib/authApi';
import AuthLayout, { AuthTabs } from '../components/AuthLayout';

function PasswordInput({ label, value, onChange, autoComplete, name }) {
  const [visible, setVisible] = useState(false);
  return (
    <div><label htmlFor={name}>{label}</label>
      <div className="cp-auth-password">
        <input id={name} type={visible ? 'text' : 'password'} name={name}
          value={value} onChange={onChange} autoComplete={autoComplete} placeholder={label} required />
        <button className="cp-auth-toggle" type="button" onClick={() => setVisible(!visible)}>
          {visible ? 'Hide' : 'Show'}
        </button>
      </div>
    </div>
  );
}

export default function Register() {
  const navigate = useNavigate();
  const [form, setForm] = useState({ full_name: '', email: '', password: '', confirm_password: '' });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const change = event => setForm(old => ({ ...old, [event.target.name]: event.target.value }));
  const strength = form.password.length < 12 ? 0 : form.password.length < 16 ? 1 : 2;

  async function submit(event) {
    event.preventDefault(); setError('');
    if (form.full_name.trim().length < 2) return setError('Please enter your full name.');
    if (form.password.length < 12 || byteLength(form.password) > 72)
      return setError('Password must be at least 12 characters and no more than 72 UTF-8 bytes.');
    if (form.password !== form.confirm_password) return setError('Passwords do not match.');
    setLoading(true);
    try {
      await authPost('register', form);
      navigate('/resend-verification', { state: { email: form.email.trim(), registered: true } });
    } catch (err) {
      if (err.code === 'VERIFICATION_DELIVERY_FAILED') {
        navigate('/resend-verification', { state: { email: form.email.trim(), deliveryFailed: true } });
      } else setError(err.message);
    } finally { setLoading(false); }
  }

  return (
    <AuthLayout mode="register">
      <h1>Create Your Account</h1><p className="cp-auth-sub">Join CivicPulse LK and make a difference in your community.</p>
      <AuthTabs mode="register" />
      {error && <p className="cp-auth-alert cp-auth-error" role="alert">{error}</p>}
      <form onSubmit={submit} className="cp-auth-form">
        <div><label htmlFor="full_name">Full Name</label><input id="full_name" name="full_name" type="text" autoComplete="name" placeholder="Enter your full name" value={form.full_name} onChange={change} maxLength={100} required /></div>
        <div><label htmlFor="email">Email</label><input id="email" name="email" type="email" autoComplete="email" placeholder="Enter your email" value={form.email} onChange={change} maxLength={254} required /></div>
        <div>
          <PasswordInput label="Password" name="password" value={form.password} onChange={change} autoComplete="new-password" />
          <div className="cp-auth-strength-label"><span>Password length</span><strong>{form.password.length === 0 ? "Not entered" : strength === 0 ? "Too short" : strength === 1 ? "Good length" : "Long"}</strong></div><div className="cp-auth-strength"><span style={{ width: `${form.password.length === 0 ? 0 : strength === 0 ? 15 : strength === 1 ? 65 : 100}%`, background: strength === 0 ? '#e29836' : strength === 1 ? '#8aba43' : '#10a34c' }} /></div>
          <p className="cp-auth-note">Use a long, unique password or passphrase (12+ characters). Length alone does not guarantee strength.</p>
        </div>
        <PasswordInput label="Confirm Password" name="confirm_password" value={form.confirm_password} onChange={change} autoComplete="new-password" />
        <button className="cp-auth-primary" type="submit" disabled={loading}>{loading ? 'Creating account...' : 'Create Account'}</button>
      </form>
      <div className="cp-auth-links"><span>Already have an account? <Link to="/login">Log in</Link></span></div>
    </AuthLayout>
  );
}
