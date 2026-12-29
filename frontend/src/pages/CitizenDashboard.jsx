import {signOut} from '../lib/session.js';
import {apiFetch} from '../lib/session.js';
import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { MapContainer, TileLayer, CircleMarker, Popup, useMap } from 'react-leaflet';
import BrandIcon from '../components/BrandIcon';
import { STATUSES, coordinates, statusOf, categoryOf, summarize } from '../lib/citizenStats';
import '../styles/citizen-dashboard.css';

const API_ORIGIN=(import.meta.env.VITE_API_ORIGIN || 'http://localhost:5000').replace(/\/$/,'');
const sriLanka=[7.8731,80.7718];
const statusInfo=issue=>STATUSES.find(s=>s.key===statusOf(issue))||{key:'unknown',label:'Unknown',color:'#74877c'};
const dateLabel=value=>{const d=new Date(value||'invalid');return Number.isFinite(d.getTime())?d.toLocaleDateString(undefined,{month:'short',day:'numeric',year:'numeric'}):'—';};
const shortDay=d=>d.toLocaleDateString(undefined,{month:'short',day:'numeric'});
function Badge({issue}) {const s=statusInfo(issue);return <span className={`cd-status cd-${s.key}`}><BrandIcon name={s.key==='resolved'?'check':s.key==='in_progress'?'bolt':s.key==='assigned'?'users':'clock'} size={14}/>{s.label}</span>;}
function PanelHeader({title,sub,children}) {return <div className="cd-panel-head"><div><h2>{title}</h2><p>{sub}</p></div>{children}</div>;}
function Donut({items,total}) {
  let cursor=0;
  const segments=items.map(item=>{const start=cursor;cursor+=item.count/total*100;return `${item.color} ${start}% ${cursor}%`;});
  return <div className="cd-donut-body"><div className="cd-donut" role="img" aria-label={`${total} reports in selected period`} style={{background:total?`conic-gradient(${segments.join(',')})`:'#e2ece4'}}><div><strong>{total}</strong><span>Reports</span></div></div><div className="cd-legend">{items.length?items.map(item=><div key={item.name}><i style={{background:item.color}}/><span>{item.name}</span><b>{Math.round(item.count/total*100)}% <small>({item.count})</small></b></div>):<p>No reports in this period yet.</p>}</div></div>;
}
function Trend({bins}) {
  const top=Math.max(4,Math.ceil(Math.max(...bins.map(b=>b.count))/4)*4);
  const x=i=>36+i*365/Math.max(1,bins.length-1), y=v=>132-v*112/top;
  const line=bins.map((b,i)=>`${x(i)},${y(b.count)}`).join(' ');
  const indexes=[0,Math.floor((bins.length-1)/2),bins.length-1];
  return <div className="cd-trend"><svg viewBox="0 0 420 160" role="img" aria-label={`Daily new reports, ${bins.reduce((s,b)=>s+b.count,0)} total`}><defs><linearGradient id="cdTrendFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#35a66a" stopOpacity=".32"/><stop offset="1" stopColor="#35a66a" stopOpacity=".02"/></linearGradient></defs>{[0,1,2,3,4].map(i=><g key={i}><line x1="36" x2="401" y1={y(top*i/4)} y2={y(top*i/4)} stroke="#dce7df"/><text x="26" y={y(top*i/4)+4} textAnchor="end">{top*i/4}</text></g>)}<polygon points={`36,132 ${line} 401,132`} fill="url(#cdTrendFill)"/><polyline points={line} fill="none" stroke="#14844c" strokeWidth="2.6" strokeLinejoin="round" strokeLinecap="round"/>{bins.map((b,i)=>b.count>0&&<circle key={i} cx={x(i)} cy={y(b.count)} r="3.3" fill="#fff" stroke="#14844c" strokeWidth="2"><title>{shortDay(b.day)}: {b.count}</title></circle>)}{indexes.map((i,j)=><text key={i} x={x(i)} y="151" textAnchor={j===0?'start':j===2?'end':'middle'}>{shortDay(bins[i].day)}</text>)}</svg><div className="cd-trend-key"><i/> New reports submitted per day</div></div>;
}
function FitMap({points}) {
  const map=useMap();
  useEffect(()=>{if(points.length===1)map.setView(points[0].position,13);else if(points.length>1)map.fitBounds(points.map(p=>p.position),{padding:[24,24],maxZoom:13});else map.setView(sriLanka,7);},[map,points]);
  return null;
}
function IssueMap({issues}) {
  const points=useMemo(()=>issues.flatMap(issue=>{const position=coordinates(issue);return position?[{issue,position}]:[];}),[issues]);
  return <><div className="cd-map"><MapContainer center={sriLanka} zoom={7} scrollWheelZoom={false} style={{height:'100%',width:'100%'}}><TileLayer
  url="https://tiles.stadiamaps.com/tiles/alidade_smooth/{z}/{x}/{y}{r}.png"
  attribution="&copy; Stadia Maps &copy; OpenMapTiles &copy; OpenStreetMap contributors"
  referrerPolicy="strict-origin"
  crossOrigin="anonymous"
  maxZoom={20}
/><FitMap points={points}/>{points.map(({issue,position})=><CircleMarker key={issue.id} center={position} radius={8} pathOptions={{color:'#fff',weight:2,fillColor:statusInfo(issue).color,fillOpacity:.95}}><Popup><strong>{issue.title}</strong><br/>{statusInfo(issue).label}<br/><Link to={`/issues/${issue.id}`}>View issue</Link></Popup></CircleMarker>)}</MapContainer></div><div className="cd-map-caption"><BrandIcon name="pin" size={16}/>{points.length} mapped {points.length===1?'report':'reports'}{points.length!==issues.length&&` · ${issues.length-points.length} without coordinates`}</div></>;
}
export default function CitizenDashboard({user}) {
  const [issues,setIssues]=useState(null),[error,setError]=useState(''),[reload,setReload]=useState(0),[days,setDays]=useState(30),[scope,setScope]=useState('community');
  useEffect(()=>{const controller=new AbortController();async function load(){setError('');setIssues(null);try{const response=await apiFetch(`${API_ORIGIN}/api/issues`,{headers:{Authorization:`Bearer ${localStorage.getItem('token')||''}`},signal:controller.signal});const data=await response.json().catch(()=>({}));if(!response.ok)throw new Error(data.message||'Could not load reports.');const list=Array.isArray(data)?data:data.issues;if(!Array.isArray(list))throw new Error('Unexpected issue data from server.');if(!controller.signal.aborted)setIssues(list);}catch(e){if(!controller.signal.aborted)setError(e.message||'Could not connect to CivicPulse.');}}load();return()=>controller.abort();},[reload]);
  const s=useMemo(()=>summarize(issues||[],user?.id,days),[issues,user?.id,days]);
  const visibleMap=scope==='mine'?s.mine:issues||[];
  const name=user?.full_name||user?.name||'Citizen';
  function logout(){void signOut();}
  const metrics=[['list','My reports',s.mine.length,'green'],['clock','Awaiting action',s.counts.submitted+s.counts.assigned,'gold'],['bolt','In progress',s.counts.in_progress,'blue'],['check','Resolved',s.counts.resolved,'green']];
  return <div className="cd-shell"><aside className="cd-sidebar"><div className="cd-sidebar-brand"><img src="/brand/civic-icon.png" alt=""/><div><strong>CivicPulse <em>LK</em></strong><small>CITIZEN PORTAL</small></div></div><nav aria-label="Citizen navigation"><Link className="cd-active" to="/dashboard"><BrandIcon name="home"/>Dashboard</Link><a href="#my-reports"><BrandIcon name="list"/>My Issues</a><Link to="/report-issue"><BrandIcon name="plus"/>Report Issue</Link><Link to="/issues"><BrandIcon name="layers"/>Community Issues</Link><Link to="/completions"><BrandIcon name="check"/>My repair feedback</Link><a href="#community-map"><BrandIcon name="map"/>Map</a><a href="#my-account"><BrandIcon name="users"/>My Account</a></nav><div className="cd-sidebar-scene"><div>A Smarter,<br/>Cleaner,<br/>Stronger<br/><em>Sri Lanka.</em></div></div><button className="cd-logout" onClick={logout}><BrandIcon name="logout" size={18}/> Sign out</button></aside><main className="cd-main"><header className="cd-hero"><div><span className="cd-welcome"><BrandIcon name="users" size={15}/> Welcome back, {name}</span><h1>Your Citizen Dashboard</h1><p>Report, track, and stay updated on local issues in your community.</p></div><button className="cd-refresh" onClick={()=>setReload(n=>n+1)} disabled={!issues&&!error}>Refresh data</button></header>
  {error?<div className="cd-message" role="alert"><strong>Unable to load dashboard data.</strong><p>{error}</p><button className="civic-btn civic-btn-outline" onClick={()=>setReload(n=>n+1)}>Try again</button> <Link to="/login">Back to login</Link></div>:!issues?<div className="cd-message" role="status">Loading your dashboard…</div>:<>
  <section className="cd-metrics" aria-label="My report statistics">{metrics.map(([icon,label,value,tone])=><article className="cd-metric" key={label}><div className={`cd-metric-icon ${tone}`}><BrandIcon name={icon} size={28}/></div><div><strong>{value}</strong><span>{label}</span></div><small>My visible reports</small></article>)}<article className="cd-report-cta"><BrandIcon name="report" size={38}/><div><h2>Report New Issue</h2><p>Spotted a problem in your community?</p></div><Link to="/report-issue"><BrandIcon name="plus" size={18}/> Report New Issue <BrandIcon name="arrow" size={17}/></Link></article></section>
  <div className="cd-grid cd-analytics"><section className="cd-panel"><PanelHeader title="Issue Categories Overview" sub="Your reports by category"><select aria-label="Analytics period" value={days} onChange={e=>setDays(Number(e.target.value))}><option value={7}>Last 7 days</option><option value={30}>Last 30 days</option><option value={90}>Last 90 days</option></select></PanelHeader><Donut items={s.distribution} total={s.periodTotal}/></section><section className="cd-panel"><PanelHeader title="Reporting Activity" sub={`New reports you submitted · last ${days} days`}/><Trend bins={s.bins}/></section></div>
  <div className="cd-grid cd-details"><section className="cd-panel" id="my-reports"><PanelHeader title="My Recent Issues" sub="Your latest reports and their current status."><Link className="cd-small-link" to="/issues">Community issues <BrandIcon name="arrow" size={15}/></Link></PanelHeader>{s.recent.length?<div className="cd-table-wrap"><table><thead><tr><th>Issue</th><th>Reported on</th><th>Status</th></tr></thead><tbody>{s.recent.map(issue=><tr key={issue.id}><td><Link className="cd-issue" to={`/issues/${issue.id}`}>{issue.image_url?<img src={issue.image_url} alt="" loading="lazy" onError={e=>{e.currentTarget.style.display='none';}}/>:<span className="cd-thumbnail"><BrandIcon name="report"/></span>}<span><b>{issue.title}</b><small>#{issue.id} · {categoryOf(issue)}</small></span></Link></td><td>{dateLabel(issue.created_at)}</td><td><Badge issue={issue}/></td></tr>)}</tbody></table></div>:<div className="cd-empty"><BrandIcon name="list" size={35}/><h3>No reports yet</h3><p>Your submitted issues will appear here.</p><Link className="civic-btn civic-btn-primary" to="/report-issue">Report your first issue</Link></div>}</section><section className="cd-panel" id="community-map"><PanelHeader title="Community Issue Map" sub="Explore reported locations."><select aria-label="Map report scope" value={scope} onChange={e=>setScope(e.target.value)}><option value="community">Community</option><option value="mine">My reports</option></select></PanelHeader><IssueMap issues={visibleMap}/><div className="cd-map-legend">{STATUSES.map(st=><span key={st.key}><i style={{background:st.color}}/>{st.label}</span>)}</div></section></div></>}
  <section className="cd-panel cd-account" id="my-account"><div><h2>My Account</h2><p>{name} · {user?.email||'Email unavailable'}</p></div><span className="cd-status cd-resolved"><BrandIcon name="users" size={15}/> Citizen</span></section><footer className="cd-footer">CiviC · People & Government, Together <span>Independent civic reporting project</span></footer></main></div>;
}
