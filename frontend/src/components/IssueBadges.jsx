import BrandIcon from './BrandIcon';
import { statusOf } from '../lib/citizenStats';
import { statusLabel, priorityLabel } from '../lib/issueView';
export function StatusBadge({issue}) {const status=statusOf(issue);return <span className={`ix-badge ix-status-${status}`}><BrandIcon name={status==='resolved'?'check':status==='in_progress'?'bolt':status==='assigned'?'users':'clock'} size={14}/>{statusLabel(issue)}</span>;}
export function PriorityBadge({issue}) {const label=priorityLabel(issue);return <span className={`ix-badge ix-priority-${label.toLowerCase()}`}><span className="ix-dot"/>{label} priority</span>;}
export function IssuePhoto({issue}) {return <div className="ix-photo"><div className="ix-photo-fallback"><BrandIcon name="report" size={42}/><span>No photo available</span></div>{issue.image_url&&<img src={issue.image_url} alt={`Reported issue: ${issue.title}`} loading="lazy" onError={e=>{e.currentTarget.style.display='none';}}/>}</div>;}
