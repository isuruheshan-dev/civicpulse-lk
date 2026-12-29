import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { authPost } from '../lib/authApi';
import AuthLayout from '../components/AuthLayout';

export default function VerifyEmail() {
  const [params] = useSearchParams();
  const token = params.get('token');
  const [status, setStatus] = useState({ loading: true, message: 'Verifying your email...', ok: false });
  const started = useRef(false);
  useEffect(() => {
    if (started.current) return;
    started.current = true;
// eslint-disable-next-line react-hooks/set-state-in-effect -- Reset state for an external request or a browser object URL before rendering stale data.
    if (!token) { setStatus({ loading: false, ok: false, message: 'Verification link is missing.' }); return; }
    authPost('verify-email', { token })
      .then(data => setStatus({ loading: false, ok: true, message: data.message }))
      .catch(err => setStatus({ loading: false, ok: false, message: err.message }));
  }, [token]);
  return <AuthLayout mode="verify">
    <h1>Email Verification</h1>
    <p className={`cp-auth-alert ${status.ok ? 'cp-auth-ok' : status.loading ? '' : 'cp-auth-error'}`}>{status.message}</p>
    <div className="cp-auth-links"><Link to="/login">Go to login</Link><Link to="/resend-verification">Request another verification email</Link></div>
  </AuthLayout>;
}
