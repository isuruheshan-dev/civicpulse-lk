import {apiFetch} from './session.js';
import { statusOf, categoryOf, CATEGORY_COLORS } from './citizenStats.js';
export const canAssign = issue => ['submitted','assigned','in_progress'].includes(statusOf(issue)) && issue.moderation_status !== 'hidden' && (!issue.work_order_stage || issue.work_order_stage==='cancelled');
export const nextStatus = issue => ({assigned:'in_progress',in_progress:'resolved'})[statusOf(issue)] || null;
export function filterQueue(rows, {search='',status='',priority='',sort='recent'}={}) {
  const q=search.trim().toLowerCase(), rank={high:3,medium:2,low:1};
  return rows.filter(i=>(!status||statusOf(i)===status)&&(!priority||i.priority===priority)&&(!q||[i.id,i.title,i.description,i.reporter_name,i.officer_name,categoryOf(i)].some(v=>String(v??'').toLowerCase().includes(q))))
    .sort((a,b)=>(sort==='priority'?(rank[b.priority]||0)-(rank[a.priority]||0):0)||(Date.parse(b.assigned_at||b.created_at)||0)-(Date.parse(a.assigned_at||a.created_at)||0)||Number(b.id)-Number(a.id));
}
export function distribution(rows){const map=new Map();for(const i of rows){const key=categoryOf(i);map.set(key,(map.get(key)||0)+1);}return [...map].sort((a,b)=>b[1]-a[1]).map(([name,count],idx)=>({name,count,color:CATEGORY_COLORS[idx%CATEGORY_COLORS.length]}));}
export const percentage=(part,total)=>total>0?Math.round(part*100/total):0;
export function recentBins(rows,days=7,now=new Date()) {const start=new Date(now);start.setHours(0,0,0,0);start.setDate(start.getDate()-days+1);const bins=Array.from({length:days},(_,i)=>{const day=new Date(start);day.setDate(day.getDate()+i);return {day,count:0};});for(const i of rows){const d=new Date(i.created_at||'invalid');if(d<start||d>now||!Number.isFinite(d.getTime()))continue;const bin=bins.find(b=>b.day.toDateString()===d.toDateString());if(bin)bin.count++;}return bins;}
export const API_ORIGIN=(import.meta.env?.VITE_API_ORIGIN||'http://localhost:5000').replace(/\/$/,'');
export async function managementRequest(path,{signal,method='GET',body}={}) {const token=localStorage.getItem('token');if(!token)throw new Error('Please log in again.');const res=await apiFetch(`${API_ORIGIN}/api/${path}`,{method,signal,headers:{Authorization:`Bearer ${token}`,...(body?{'Content-Type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{})});const data=await res.json().catch(()=>({}));if(!res.ok)throw new Error(data.message||`Request failed (HTTP ${res.status}).`);return data;}
