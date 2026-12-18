const R=require('./workOrderRules');
const W=require('./workforceRules');
const weights={quality:35,targets:25,satisfaction:20,timeliness:10,financial:10};
const difficulty={low:1,medium:2,high:3,critical:4};
const integer=(v,min,max,label)=>{if(!['number','string'].includes(typeof v)||!/^\d+$/.test(String(v))||!Number.isSafeInteger(Number(v))||Number(v)<min||Number(v)>max)throw R.error(400,`${label} must be a whole number between ${min} and ${max}`);return Number(v);};
function period(v){return W.period(v);}
function target(v){return integer(v,1,1000,'Target points');}
function quality(v){return integer(v,0,100,'Quality score');}
function stats(rows){const n=rows.length, rated=rows.filter(r=>r.rating!==null&&r.rating!==undefined), points=rows.reduce((s,r)=>s+(difficulty[r.severity]||0),0),timely=rows.filter(r=>r.on_time===true).length,reconciled=rows.filter(r=>r.reconciled===true).length;
 return {closed:n,points,rated:rated.length,averageRating:rated.length? rated.reduce((s,r)=>s+Number(r.rating),0)/rated.length:null,timely,reconciled,missingFeedback:n-rated.length};}
function evaluate(metrics,targetPoints,qualityScore){const n=metrics.closed;target(targetPoints);if(!n)return {components:{quality:null,targets:0,satisfaction:null,timeliness:null,financial:null},score_bps:0,bonus_bps:0};
 const components={quality:quality(qualityScore),targets:Math.min(100,metrics.points/targetPoints*100),satisfaction:metrics.rated?metrics.averageRating*20:null,timeliness:metrics.timely/n*100,financial:metrics.reconciled/n*100};
 const used=Object.keys(weights).filter(k=>components[k]!==null);const score_bps=Math.round(100*used.reduce((s,k)=>s+components[k]*weights[k],0)/used.reduce((s,k)=>s+weights[k],0));
 // Bonus is 20% of base multiplied by score, only if score >=70 and all cases reconciled.
 const bonus_bps=score_bps>=7000&&metrics.reconciled===n?Math.round(score_bps*0.2):0;
 return {components,score_bps,bonus_bps};}
function assertClosedMonth(p,current){if(p.slice(0,7)>=current)throw R.error(409,'Finalize performance only after the month has ended in Sri Lanka');}
function bonusCents(base,bps){const b=Number(base),r=Number(bps);if(!Number.isSafeInteger(b)||b<0||b>10000000000||!Number.isInteger(r)||r<0||r>2000)throw R.error(400,'Invalid bonus calculation');return Math.floor((b*r+5000)/10000);}
module.exports={weights,difficulty,period,target,quality,stats,evaluate,assertClosedMonth,bonusCents};
