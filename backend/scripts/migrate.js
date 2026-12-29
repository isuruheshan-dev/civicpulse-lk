// Explicit local/demo bootstrap or reviewed upgrade; never re-run older migrations on existing data.
require('dotenv').config();
const fs=require('node:fs');const path=require('node:path');
const pool=require('../db');
const dir=path.resolve(__dirname,'../../database');
const mode=process.argv[2];
async function main(){
 const client=await pool.connect();
 try{
  await client.query("SELECT pg_advisory_lock(9132026)");
  const exists=(await client.query("SELECT to_regclass('public.users') AS name")).rows[0].name;
  if(mode==='init'){
   if(exists)throw Error('Database already has a users table. Do not bootstrap an existing database; use the documented migration steps.');
   await client.query(fs.readFileSync(path.join(dir,'schema.sql'),'utf8'));
   const files=['09_moderation.sql','10_ban_appeals.sql','11_reban_appeal_fix.sql','12_auth_upgrade.sql','13_work_orders.sql','14_budget_requests.sql','15_finance_management.sql','16_workforce_payroll.sql','16a_workforce_duplicate_guard.sql','17_completion_verification.sql','18_performance_audit.sql','19_security_hardening.sql'];
   for(const file of files){await client.query(fs.readFileSync(path.join(dir,'migrations',file),'utf8'));console.log('Applied '+file);}
   await client.query(fs.readFileSync(path.join(dir,'categories.sql'),'utf8'));
  }else if(mode==='phase13'){
   if(!exists||!(await client.query("SELECT to_regclass('public.performance_evaluations') AS name")).rows[0].name)throw Error('Migration 18 must already be installed.');
   await client.query(fs.readFileSync(path.join(dir,'migrations','19_security_hardening.sql'),'utf8'));
   console.log('Migration 19 applied. No payroll statements or accounts removed.');
  }else throw Error('Use npm run db:init (empty database) or npm run db:phase13 (existing Phase 12 database)');
 }catch(e){await client.query('ROLLBACK').catch(()=>{});throw e;}
 finally{await client.query('SELECT pg_advisory_unlock(9132026)').catch(()=>{});client.release();}
}
main().catch(e=>{console.error('Migration failed:',e.message);process.exitCode=1;}).finally(()=>pool.end());
