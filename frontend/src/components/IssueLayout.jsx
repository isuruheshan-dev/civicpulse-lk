import { Link, useNavigate } from 'react-router-dom';
import BrandIcon from './BrandIcon';
import '../styles/citizen-dashboard.css';
import '../styles/issue-experience.css';
export default function IssueLayout({active,title,subtitle,kicker,action,children}) {
  const navigate=useNavigate();
  let user; try {user=JSON.parse(localStorage.getItem('user'));} catch {user=null;}
  const links=[['dashboard','/dashboard','home','Dashboard'],['issues','/issues','layers','Community Issues'],...(user?.role==='citizen'?[['completions','/completions','check','My repair feedback']]:[]),...(user?.role==='field_officer'?[]:[['report','/report-issue','plus','Report Issue']]),...(user?.role==='admin'?[['moderation','/admin/moderation','shield','Moderation']]:[])];
  return <div className="cd-shell ix-shell"><aside className="cd-sidebar"><div className="cd-sidebar-brand"><img src="/brand/civic-icon.png" alt=""/><div><strong>CivicPulse <em>LK</em></strong><small>COMMUNITY PORTAL</small></div></div><nav aria-label="Issue navigation">{links.map(([key,to,icon,label])=><Link key={key} to={to} className={active===key?'cd-active':''} aria-current={active===key?'page':undefined}><BrandIcon name={icon}/>{label}</Link>)}</nav><div className="cd-sidebar-scene"><div>A Smarter,<br/>Cleaner,<br/>Stronger<br/><em>Sri Lanka.</em></div></div><button type="button" className="cd-logout" onClick={()=>{localStorage.removeItem('token');localStorage.removeItem('user');navigate('/login');}}><BrandIcon name="logout" size={18}/> Sign out</button></aside><main className="cd-main ix-main"><header className="cd-hero ix-hero"><div><span className="cd-welcome"><BrandIcon name="shield" size={15}/>{kicker}</span><h1>{title}</h1><p>{subtitle}</p></div>{action}</header>{children}<footer className="cd-footer">CiviC · People & Government, Together <span>Independent civic reporting project</span></footer></main></div>;
}
