import { Link } from 'react-router-dom';
import BrandIcon from './BrandIcon';
import '../pages/AuthPages.css';

const benefits = [
  ['shield', 'Verified Participation', 'Email-verified accounts help keep community reporting accountable.'],
  ['clock', 'Track Your Reports', 'Follow the progress of reported issues from submission to resolution.'],
  ['users', 'Greater Community Impact', 'Work together for a cleaner, safer Sri Lanka.'],
];

export default function AuthLayout({ mode, children }) {
  const isEntry = mode === 'login' || mode === 'register';
  return <main className="cp-auth-shell">
    <div className="cp-auth-scenery" aria-hidden="true" />
    <div className="cp-auth-curve" aria-hidden="true" />
    <div className="cp-auth-inner">
      <aside className="cp-auth-intro">
        <span className="cp-auth-eyebrow"><BrandIcon name="shield" size={20} /> Secure · Verified · Connected</span>
        <h2>Secure Civic<br />Engagement for<br />a <em>Stronger<br />Sri Lanka</em></h2>
        <div className="cp-auth-gold-rule" aria-hidden="true" />
        <p className="cp-auth-intro-copy">Be part of a safer, cleaner and more responsive Sri Lanka. Report local issues and follow their progress with CivicPulse LK.</p>
        <div className="cp-auth-benefits">{benefits.map(([icon,title,description]) => <div key={title} className="cp-auth-benefit"><span><BrandIcon name={icon} size={28}/></span><div><h3>{title}</h3><p>{description}</p></div></div>)}</div>
      </aside>
      <section className={`cp-auth-card${mode === 'appeal' ? ' cp-auth-card-wide' : ''}`}>
        <Link className="cp-auth-brand" to="/"><img src="/brand/civic-logo.webp" alt="CiviC"/><span>CivicPulse <em>LK</em></span></Link>
        {children}
        {isEntry && <div className="cp-auth-footer"><Link to="/resend-verification">Resend verification</Link><span aria-hidden="true"/><Link to="/forgot-password">Forgot password?</Link></div>}
      </section>
    </div>
  </main>;
}
export function AuthTabs({mode}) {
  return <nav className="cp-auth-tabs" aria-label="Account access"><Link to="/login" className={mode==='login'?'selected':''} aria-current={mode==='login'?'page':undefined}><BrandIcon name="login" size={18}/> Log In</Link><Link to="/register" className={mode==='register'?'selected':''} aria-current={mode==='register'?'page':undefined}><BrandIcon name="users" size={18}/> Register</Link></nav>;
}
