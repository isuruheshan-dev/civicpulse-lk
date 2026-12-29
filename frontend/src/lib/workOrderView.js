import {apiFetch} from './session.js';
import { API_ORIGIN, managementRequest } from './managementView.js';
export const stageLabels = {pending_review:'Inspection under review',revision_requested:'Revision required',budget_required:'Funding approval required',approved:'Approved · ready to start',in_progress:'Work in progress',awaiting_feedback:'Awaiting citizen feedback',awaiting_final_review:'Awaiting final review',closed:'Resolved & closed',cancelled:'Cancelled',none:'Awaiting inspection'};
export const stageOf = row => row?.stage || 'none';
export const stageLabel = row => stageLabels[stageOf(row)] || 'Unknown stage';
export const canInspect = row => ['none','revision_requested','cancelled'].includes(stageOf(row));
export const canReview = row => stageOf(row)==='pending_review';
export const canCancel = row => ['pending_review','revision_requested','budget_required','approved'].includes(stageOf(row));
export const canStart = row => stageOf(row)==='approved';
export function filterOrders(rows,search,stage){const q=search.trim().toLowerCase();return rows.filter(row=>(!stage||stageOf(row)===stage)&&(!q||[row.issue_id,row.title,row.officer_name].some(v=>String(v??'').toLowerCase().includes(q))));}
export const orderRequest=(path='',options)=>managementRequest(`work-orders${path}`,options);
export async function submitInspection(id,fields,image,revision){const token=localStorage.getItem('token');if(!token)throw new Error('Please log in again.');const body=new FormData();for(const [key,value] of Object.entries(fields))body.append(key,String(value));body.append('revision',String(revision||0));body.append('image',image);const response=await apiFetch(`${API_ORIGIN}/api/work-orders/${encodeURIComponent(id)}/inspection`,{method:'POST',headers:{Authorization:`Bearer ${token}`},body});const data=await response.json().catch(()=>({}));if(!response.ok)throw new Error(data.message||'Inspection submission failed');return data;}
