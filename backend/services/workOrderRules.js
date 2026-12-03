const stages = ['pending_review','revision_requested','budget_required','approved','in_progress','cancelled'];
const error = (status,message) => Object.assign(new Error(message),{status});
const positiveId = v => (typeof v === 'number' || typeof v === 'string') && /^[1-9]\d*$/.test(String(v)) && Number.isSafeInteger(Number(v));
function text(v,label,min,max){if(typeof v!=='string'||v.trim().length<min||v.trim().length>max)throw error(400,`${label} must contain ${min}–${max} characters`);return v.trim();}
function integer(v,label,max){if(!positiveId(v)||Number(v)>max)throw error(400,`${label} must be an integer between 1 and ${max}`);return Number(v);}
function validateInspection(b={}){
 if(!b||typeof b!=='object')throw error(400,'Inspection fields are required');
 if(!['low','medium','high','critical'].includes(b.severity))throw error(400,'Select a valid severity');
 if(![true,false,'true','false'].includes(b.funding_required))throw error(400,'Select whether additional funding is required');
 return {findings:text(b.findings,'Inspection findings',30,3000), severity:b.severity, workers:integer(b.workers,'Required workers',1000), estimated_days:integer(b.estimated_days,'Estimated days',365), materials:text(b.materials,'Materials and equipment',3,2000), proposed_solution:text(b.proposed_solution,'Proposed solution',30,3000), funding_required:b.funding_required===true||b.funding_required==='true'};
}
function supportedImage(file){const b=file?.buffer;if(!Buffer.isBuffer(b)||b.length>5*1024*1024)return false;return file.mimetype==='image/jpeg'?b.length>=3&&b[0]===255&&b[1]===216&&b[2]===255:file.mimetype==='image/png'?b.length>=8&&b.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])):file.mimetype==='image/webp'?b.length>=12&&b.toString('ascii',0,4)==='RIFF'&&b.toString('ascii',8,12)==='WEBP':false;}
function assertOpen(issue){if(!issue||issue.moderation_status!=='visible')throw error(404,'Visible issue not found');if(!['assigned','in_progress'].includes(issue.status))throw error(409,'Only assigned, unresolved reports can enter the work order workflow');}
function assertOfficer(assignment,actor){if(!assignment||String(assignment.officer_id)!==String(actor))throw error(403,'This report is not currently assigned to you');}
function assertRevision(order,revision){if(!order||!positiveId(revision)||Number(revision)!==Number(order.current_revision))throw error(409,'Work order has changed. Refresh and try again.');}
function canSubmit(order){return !order||['revision_requested','cancelled'].includes(order.stage);}
function reviewStage(order,decision,funding){if(!order||order.stage!=='pending_review')throw error(409,'Only a pending inspection can be reviewed');if(decision==='approve')return funding?'budget_required':'approved';if(decision==='revise'||decision==='reject')return 'revision_requested';throw error(400,'Invalid review decision');}
function assertStart(order){if(!order||order.stage!=='approved')throw error(409,'Work can start only after inspection approval and funding authorization');}
function assertCancel(order){if(!order||!['pending_review','revision_requested','budget_required','approved'].includes(order.stage))throw error(409,'Only a work order that has not started can be cancelled');}
module.exports={stages,error,positiveId,text,validateInspection,supportedImage,assertOpen,assertOfficer,assertRevision,canSubmit,reviewStage,assertStart,assertCancel};
