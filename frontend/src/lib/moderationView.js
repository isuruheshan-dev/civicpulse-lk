export const PAGE_SIZE = 50;
export const MOD_TABS = ['reports','users','appeals','history'];
export const tabOf = value => MOD_TABS.includes(value) ? value : 'reports';
export const label = value => String(value || 'Unknown').replaceAll('_',' ').replace(/^./, c=>c.toUpperCase());
export function matches(query,...fields){const q=query.trim().toLowerCase();return !q || fields.some(v=>String(v??'').toLowerCase().includes(q));}
export function currentPending(appeal){return appeal.status==='pending' && appeal.is_current_ban===true && appeal.is_banned===true;}
export function validReason(reason){return typeof reason==='string'&&reason.trim().length>=10&&reason.trim().length<=500;}
export function actionRequest({kind,id,action},reason){
 if(!/^[1-9]\d*$/.test(String(id))||!validReason(reason))throw new Error('Invalid target or reason (10–500 characters required).');
 if(kind==='appeal'&&['approve','reject'].includes(action))return {path:`appeals/${id}/review`,body:{decision:action,reason:reason.trim()}};
 if(kind==='issue'&&['hide','restore'].includes(action))return {path:`moderation/issues/${id}/${action}`,body:{reason:reason.trim()}};
 if(kind==='user'&&['ban','unban'].includes(action))return {path:`moderation/users/${id}/${action}`,body:{reason:reason.trim()}};
 throw new Error('Invalid moderation action.');
}
export function safePhoto(value){try{const url=new URL(value);return ['https:','http:'].includes(url.protocol)?url.href:null;}catch{return null;}}
export function formatDate(value){const d=new Date(value||'invalid');return Number.isFinite(d.getTime())?d.toLocaleString():'—';}
