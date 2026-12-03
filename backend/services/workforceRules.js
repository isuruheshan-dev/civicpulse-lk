const R=require('./workOrderRules');
const B=require('./budgetRules');
const F=require('./financeRules');
const zero=v=>v==='0'||v==='0.0'||v==='0.00'||v===undefined||v===''?0:B.cents(v);
function id(v){if(!R.positiveId(v))throw R.error(400,'Select a valid record');return v;}
function date(v){if(typeof v!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(v)||v<'2000-01-01'||v>'2099-12-31')throw R.error(400,'Invalid work date');const d=new Date(v+'T00:00:00Z');if(!Number.isFinite(d.getTime())||d.toISOString().slice(0,10)!==v)throw R.error(400,'Invalid work date');return v;}
function period(v){if(typeof v!=='string'||!/^\d{4}-\d{2}$/.test(v))throw R.error(400,'Select a payroll month');return date(v+'-01');}
function profile(b={}){if(!['permanent','temporary'].includes(b.kind))throw R.error(400,'Select employment type');const job=R.text(b.job_title,'Job title',2,100);return b.kind==='permanent'?{kind:b.kind,user:id(b.user_id),job,base:B.cents(b.base),allowance:zero(b.allowance),hourly:0}:{kind:b.kind,user:null,name:R.text(b.name,'Worker name',2,120),job,base:0,allowance:0,hourly:B.cents(b.hourly)};}
function attendance(b={}){if(!R.positiveId(b.hours)||Number(b.hours)>16)throw R.error(400,'Hours must be a whole number from 1 to 16');return {day:date(b.work_date),hours:Number(b.hours),note:R.text(b.note,'Attendance note',5,1000)};}
function assertWork(order,actor){F.assertActive(order,actor);}
function assertTeam(count,limit){if(Number(count)>=Number(limit))throw R.error(409,'Team already meets the inspected worker count');}
function assertAttendanceDay(day,start,today){if(!start||day<start||day>today)throw R.error(400,'Attendance must be between work start and today (Sri Lanka time)');}
function assertReview(row,actor,decision){if(!row||row.status!=='pending')throw R.error(409,'Only pending records can be reviewed');if(String(row.created_by??row.submitted_by)===String(actor))throw R.error(403,'You cannot review your own submission');if(!['approve','reject'].includes(decision))throw R.error(400,'Choose approve or reject');}
function assertPay(row,actor){if(!row||row.status!=='approved')throw R.error(409,'Only approved unpaid payroll can be paid');if(String(row.reviewed_by)===String(actor))throw R.error(403,'The reviewer cannot record payment');}
function gross(p,overtime){const result=Number(p.base_cents)+Number(p.allowance_cents)+overtime;if(!Number.isSafeInteger(result)||result<1||result>10000000000)throw R.error(400,'Gross salary outside supported range');return result;}
module.exports={zero,id,date,period,profile,attendance,assertWork,assertTeam,assertAttendanceDay,assertReview,assertPay,gross};
