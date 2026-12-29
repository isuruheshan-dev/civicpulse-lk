// Owner-operated maintenance command. Stop all application instances and back up
// PostgreSQL before running --apply. Default mode only counts legacy rows.
require('dotenv').config();
const crypto=require('node:crypto');
const pool=require('../db');
const cloudinary=require('../config/cloudinary');
const tables=['work_order_budgets','finance_expenses','finance_supplements'];
const apply=process.argv.includes('--apply');
async function main(){
 for(const table of tables){
  const rows=(await pool.query(`SELECT id,evidence_public_id,evidence_url FROM ${table} WHERE evidence_url NOT LIKE 'authenticated:%' ORDER BY id`)).rows;
  console.log(table+': '+rows.length+' legacy record(s)');
  if(!apply)continue;
  for(const row of rows){
   const original=row.evidence_public_id;
   if(typeof original!=='string'||!original.startsWith('civicpulse/'))throw Error('Unexpected asset ID; review record '+table+'/'+row.id+' manually');
   // Deterministic alternative ID permits safe retry if Cloudinary rename succeeds but DB update fails.
   const next='civicpulse/private-evidence/'+crypto.createHash('sha256').update(original).digest('hex');
   let asset;
   try{asset=await cloudinary.api.resource(next,{resource_type:'image',type:'authenticated'});}
   catch(e){
    if(Number(e.http_code||e.error?.http_code)!==404)throw e;
    asset=await cloudinary.uploader.rename(original,next,{resource_type:'image',type:'upload',to_type:'authenticated',invalidate:true,overwrite:false});
   }
   if(asset.public_id!==next||!['jpg','jpeg','png','webp'].includes(asset.format))throw Error('Unexpected migrated asset format/id');
   const updated=await pool.query(`UPDATE ${table} SET evidence_public_id=$1,evidence_url=$2 WHERE id=$3 AND evidence_public_id=$4 AND evidence_url NOT LIKE 'authenticated:%'`,[next,'authenticated:'+asset.format,row.id,original]);
   if(updated.rowCount!==1)throw Error('Database record changed: stop and inspect '+table+'/'+row.id);
   console.log('Migrated '+table+'/'+row.id);
  }
 }
 if(!apply)console.log('Dry run only. No cloud assets or database records changed.');
 else console.log('Migration finished. Verify old URLs return an access error after CDN invalidation; cached or previously downloaded copies cannot be recalled.');
}
main().catch(e=>{console.error('Evidence migration stopped:',e.message||e.name);process.exitCode=1;}).finally(()=>pool.end());
