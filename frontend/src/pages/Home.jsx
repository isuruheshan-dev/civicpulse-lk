import { Link } from 'react-router-dom';
import BrandIcon from '../components/BrandIcon';
import '../styles/civic-brand.css';

const features = [
  ['report','Report Issues','Submit local issues with photos, descriptions and important details.'],
  ['map','Map-Based Location','Pin the exact location on an interactive map for clearer reporting.'],
  ['chart','Status Tracking','Follow each report from submission through assignment to resolution.'],
  ['shield','Admin Moderation','Reports and appeals can be reviewed to help keep the platform reliable.'],
  ['users','Community Impact','Help make your neighbourhood cleaner, safer and more connected.'],
];
const stages = ['Submitted','Assigned','In progress','Resolved'];
function Preview() {
  return <div className="civic-preview" aria-label="Illustrative dashboard preview, not live statistics">
    <div className="civic-preview-sidebar">
      <img src="/brand/civic-logo.webp" alt="" />
      <span>CivicPulse LK</span>
      {[[ 'home','Dashboard'],['list','My issues'],['plus','Report issue'],['map','Location']].map(([icon,label],i)=><div key={label} className={i===0?'preview-active':''}><BrandIcon name={icon} size={17}/>{label}</div>)}
      <small>People.<br/>Government.<br/>Together.</small>
    </div>
    <div className="civic-preview-body">
      <div className="preview-heading"><strong>Dashboard</strong><span>PREVIEW</span></div>
      <div className="preview-metrics">{[['list','My reports'],['clock','In progress'],['check','Resolved']].map(([icon,label])=><div key={label}><span className="preview-icon"><BrandIcon name={icon} size={21}/></span><span><b>—</b><small>{label}</small></span></div>)}</div>
      <div className="preview-grid">
        <div className="preview-card"><h3>Example issue</h3><div className="preview-issue"><span className="preview-issue-art"><BrandIcon name="report" size={36}/></span><div><b>Road damage</b><small>Community report</small><span className="preview-status">In progress</span></div></div></div>
        <div className="preview-card"><h3>Resolution progress</h3><div className="preview-timeline">{stages.map((stage,i)=><div key={stage}><span className={`preview-dot step-${i}`}>{i<2?<BrandIcon name="check" size={13}/>:i+1}</span><small>{stage}</small></div>)}</div></div>
      </div>
      <div className="preview-card preview-map-card"><svg viewBox="0 0 220 90" aria-hidden="true"><rect width="220" height="90" fill="#e8efdf"/><path d="M0 5 80 40 110 25 220 70M-10 65 50 45 90 85 160 50 230 20M60 0l22 90M150 0l-20 90M200 0l-20 90" stroke="#fff" strokeWidth="10" fill="none"/><path d="M0 78Q55 85 96 53T220 37" stroke="#a2d9e8" strokeWidth="15" fill="none"/><path d="M0 13 105 40 220 12M32 90l80-50 75 50" stroke="#f4d57b" strokeWidth="3" fill="none"/><path d="M124 34c0 10-13 22-13 22S98 44 98 34a13 13 0 1 1 26 0" fill="#087c50" stroke="white" strokeWidth="2"/><circle cx="111" cy="34" r="5" fill="white"/></svg><div><b>Issue location</b><small>Select a point on the map</small></div></div>
    </div>
  </div>;
}
export default function Home() {
  const token = localStorage.getItem('token');
  let role;
  try { role = JSON.parse(localStorage.getItem('user'))?.role; } catch { /* ignore malformed local storage */ }
  const canReport = !role || role==='citizen' || role==='admin';
  return <main className="civic-home">
    <section className="civic-hero">
      <div className="civic-hero-curve" aria-hidden="true"/>
      <div className="civic-skyline" aria-hidden="true"/>
      <div className="civic-hero-inner">
        <div className="civic-hero-copy">
          <div className="civic-eyebrow"><BrandIcon name="pin" size={18}/> A smarter, cleaner, stronger Sri Lanka</div>
          <h1>Report Community<br className="civic-desktop-break"/> Issues &amp; Track the <em>Progress to Resolution</em></h1>
          <p>CivicPulse LK is a smart platform for Sri Lankans to report local issues — from potholes and garbage to streetlights and drainage — and track how they are being resolved.</p>
          <div className="civic-hero-actions">
            {canReport && <Link className="civic-btn civic-btn-primary" to={token?'/report-issue':'/login'}><BrandIcon name="plus"/> Report an Issue <BrandIcon name="arrow" size={19}/></Link>}
            <Link className="civic-btn civic-btn-outline" to="/issues"><BrandIcon name="layers"/> Explore Issues <BrandIcon name="arrow" size={19}/></Link>
          </div>
          <div className="civic-trust"><span><BrandIcon name="shield" size={18}/> Email verification</span><span><BrandIcon name="bolt" size={18}/> Status tracking</span><span><BrandIcon name="users" size={18}/> Community first</span></div>
        </div>
        <div className="civic-preview-wrap"><Preview/></div>
      </div>
    </section>
    <section className="civic-features" aria-labelledby="civic-features-title">
      <div className="civic-section-kicker">PLATFORM FEATURES</div>
      <h2 id="civic-features-title">A Complete Civic Solution for Local Communities</h2>
      <div className="civic-feature-grid">{features.map(([icon,title,description])=><article className="civic-feature" key={title}><div className="civic-feature-icon"><BrandIcon name={icon} size={32}/></div><h3>{title}</h3><p>{description}</p></article>)}</div>
    </section>
    <footer className="civic-home-footer"><div className="civic-landscape" aria-hidden="true"/><div className="civic-footer-content"><span><BrandIcon name="users"/> People</span><span><BrandIcon name="shield"/> Accountability</span><span><BrandIcon name="check"/> Together</span><small>Independent civic-tech portfolio project · Sri Lanka</small></div></footer>
  </main>;
}
