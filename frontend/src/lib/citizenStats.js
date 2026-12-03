export const STATUSES = [
  { key: 'submitted', label: 'Submitted', color: '#74877c' },
  { key: 'assigned', label: 'Assigned', color: '#347dc0' },
  { key: 'in_progress', label: 'In progress', color: '#c18b16' },
  { key: 'resolved', label: 'Resolved', color: '#16864f' },
];
const categories = {1:'Road Damage',2:'Street Lighting',3:'Garbage',4:'Drainage',5:'Water Supply'};
export const CATEGORY_COLORS = ['#0b6943','#51a96a','#d5a431','#94c68a','#b8d8c2','#829a91'];
export const statusOf = issue => String(issue.status || '').trim().toLowerCase().replace(/\s+/g,'_');
export const categoryOf = issue => issue.category_name || issue.category || categories[issue.category_id] || 'Other';
export function coordinates(issue) {
  const {latitude,longitude} = issue;
  if (latitude == null || longitude == null || String(latitude).trim()==='' || String(longitude).trim()==='') return null;
  const lat=Number(latitude), lng=Number(longitude);
  return Number.isFinite(lat)&&Number.isFinite(lng)&&Math.abs(lat)<=90&&Math.abs(lng)<=180 ? [lat,lng] : null;
}
export function summarize(issues,userId,days=30,now=new Date()) {
  const mine=issues.filter(i=>userId!=null && String(i.user_id)===String(userId));
  const counts=Object.fromEntries(STATUSES.map(s=>[s.key,mine.filter(i=>statusOf(i)===s.key).length]));
  const recent=[...mine].sort((a,b)=>(Date.parse(b.created_at)||0)-(Date.parse(a.created_at)||0)||Number(b.id)-Number(a.id)).slice(0,5);
  const grouped=new Map();
  const start=new Date(now); start.setHours(0,0,0,0); start.setDate(start.getDate()-days+1);
  const bins=Array.from({length:days},(_,i)=>{const day=new Date(start);day.setDate(day.getDate()+i);return {day,count:0};});
  for(const issue of mine){
    const date=new Date(issue.created_at || 'invalid');
    if(!Number.isFinite(date.getTime())||date<start||date>now) continue;
    const name=categoryOf(issue);grouped.set(name,(grouped.get(name)||0)+1);
    const bin=bins.find(b=>b.day.toDateString()===date.toDateString()); if(bin)bin.count++;
  }
  const distribution=[...grouped.entries()].sort((a,b)=>b[1]-a[1]).map(([name,count],i)=>({name,count,color:CATEGORY_COLORS[i%CATEGORY_COLORS.length]}));
  return {mine,counts,recent,distribution,bins,periodTotal:distribution.reduce((s,c)=>s+c.count,0)};
}
