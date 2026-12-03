const R=require('./workOrderRules');
const B=require('./budgetRules');
function validateAllocation(b={}){return {amount:B.cents(b.amount),reference:R.text(b.reference,'Allocation reference',3,100).toUpperCase(),note:R.text(b.note,'Allocation note',10,1500)};}
function validateClaim(b={},type){const fields={amount:B.cents(b.amount),reference:R.text(b.reference,'Reference',3,120)};if(type==='supplement')return {...fields,reason:R.text(b.reason,'Funding justification',30,2000)};if(!B.categories.includes(b.category))throw R.error(400,'Select a valid category');return {...fields,category:b.category,supplier:R.text(b.supplier,'Supplier or payee',2,120),description:R.text(b.description,'Expense description',10,1000)};}
function assertActive(order,actor){if(!order||order.stage!=='in_progress'||order.moderation_status!=='visible')throw R.error(409,'An active visible work order is required');R.assertOfficer(order,actor);}
function enough(available,amount,message='Insufficient available funds'){if(!Number.isSafeInteger(Number(available))||Number(available)<amount)throw R.error(409,message);}
function assertReview(row,actor,decision){if(!row||row.status!=='pending')throw R.error(409,'Only pending records can be reviewed');if(String(row.officer_id)===String(actor))throw R.error(403,'You cannot review your own request');if(!['approve','reject'].includes(decision))throw R.error(400,'Choose approve or reject');}
function assertPayment(row,actor){if(!row||row.status!=='verified')throw R.error(409,'Only verified unpaid expenses can be recorded as paid');if(String(row.officer_id)===String(actor))throw R.error(403,'You cannot pay your own claim');}
module.exports={validateAllocation,validateClaim,assertActive,enough,assertReview,assertPayment};
