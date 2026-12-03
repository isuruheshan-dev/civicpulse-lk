const R=require('./workOrderRules');
const MAX_TOTAL=10000000000; // Rs 100,000,000.00 demo ceiling, not a legal limit
const categories=['labor','materials','equipment','transport','other'];
function cents(value){
 if(typeof value!=='string'||!/^\d{1,9}(\.\d{1,2})?$/.test(value))throw R.error(400,'Unit cost must be a positive LKR amount with at most two decimal places');
 const [whole,fraction='']=value.split('.');const n=Number(whole)*100+Number(fraction.padEnd(2,'0'));
 if(n<1||n>MAX_TOTAL)throw R.error(400,'Unit cost is outside the supported amount range');return n;
}
function validateBudget(body={}){
 let raw;try{raw=JSON.parse(body.items);}catch{throw R.error(400,'Invalid budget items');}
 if(!Array.isArray(raw)||raw.length<1||raw.length>12)throw R.error(400,'Include 1–12 itemized expenses');
 let total=0;
 const items=raw.map((v,i)=>{if(!v||typeof v!=='object'||!categories.includes(v.category))throw R.error(400,`Select a valid expense category for item ${i+1}`);
 const quantity=Number(v.quantity);if(!R.positiveId(v.quantity)||quantity>100000)throw R.error(400,'Quantity must be a whole number from 1 to 100,000');
 const unit_cost_cents=cents(v.unit_cost);const line_total_cents=quantity*unit_cost_cents;total+=line_total_cents;if(total>MAX_TOTAL)throw R.error(400,'Total exceeds the demonstration budget ceiling of LKR 100,000,000');
 return {category:v.category,description:R.text(v.description,'Item description',3,160),quantity,unit:R.text(v.unit,'Unit',1,30),unit_cost_cents,line_total_cents,reference:R.text(v.reference,'Quotation or rate reference',3,120)};});
 return {items,total_cents:total,justification:R.text(body.justification,'Budget justification',30,2000)};
}
function assertFundingStage(order,inspection,assignment){if(!order||order.stage!=='budget_required'||inspection?.funding_required!==true)throw R.error(409,'Budget requests require an approved inspection that needs funding');if(String(order.officer_id)!==String(assignment?.officer_id))throw R.error(409,'Assignment changed. Refresh the work order.');}
function assertSubmission(latest,previous){if(String(previous)!==String(latest?.id??0))throw R.error(409,'Budget has changed. Refresh before submitting.');if(latest&&!['rejected','revision_requested'].includes(latest.status))throw R.error(409,'An active budget already exists');}
function assertReview(latest,id,actor,decision){if(!latest||String(latest.id)!==String(id)||latest.status!=='pending'||latest.voided_at)throw R.error(409,'Only the current pending budget can be reviewed');if(String(latest.officer_id)===String(actor))throw R.error(403,'You cannot review your own request');if(!['approve','reject','revise'].includes(decision))throw R.error(400,'Invalid budget decision');return {approve:'approved',reject:'rejected',revise:'revision_requested'}[decision];}
function assertFundedStart(order,inspection,budget){if(!inspection)throw R.error(409,'Inspection missing');if(inspection.funding_required&&(!budget||budget.status!=='approved'||budget.voided_at||String(budget.officer_id)!==String(order.officer_id)||String(budget.inspection_revision)!==String(order.current_revision)))throw R.error(409,'A current approved budget is required before work can start');}
module.exports={MAX_TOTAL,categories,cents,validateBudget,assertFundingStage,assertSubmission,assertReview,assertFundedStart};
