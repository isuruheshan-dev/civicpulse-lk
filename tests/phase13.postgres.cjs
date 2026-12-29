// Run ONLY on a newly bootstrapped disposable database. Uses real PostgreSQL and Express.
// No Cloudinary/SMTP network calls, no real users, no real money.
const assert=require('node:assert/strict');
const path=require('node:path');
const {randomBytes}=require('node:crypto');
require('../backend/node_modules/dotenv').config({path:path.resolve(__dirname,'../backend/.env')});
if(process.env.DB_NAME!=='civicpulse_phase13_test'||process.env.DATABASE_URL){throw Error('Use DB_NAME=civicpulse_phase13_test, not your normal database or DATABASE_URL');}
process.env.NODE_ENV='development';process.env.JWT_SECRET=randomBytes(32).toString('hex');process.env.RATE_LIMIT_STORE='postgres';
process.env.ALLOWED_ORIGINS='http://localhost:5173';
const pool=require('../backend/db');
const bcrypt=require('../backend/node_modules/bcryptjs');
const app=require('../backend/server');
let server;let count=0;
async function main(){
 const users=(await pool.query('SELECT count(*)::int AS n FROM users')).rows[0].n;
 assert.equal(users,0,'Test database must contain zero users; do not use your actual database');
 const pw='Synthetic-Test-Password-13!';
 const hash=await bcrypt.hash(pw,10);
 const ids={};
 for(const role of ['admin','citizen','field_officer','finance_officer','field_officer_2']){
  ids[role]=(await pool.query('INSERT INTO users(full_name,email,password_hash,role,email_verified_at) VALUES($1,$2,$3,$4,now()) RETURNING id',[role,role+'@example.test',hash,role==='field_officer_2'?'field_officer':role])).rows[0].id;
 }
 server=app.listen(0,'127.0.0.1');await new Promise((resolve,reject)=>server.once('listening',resolve).once('error',reject));const origin='http://127.0.0.1:'+server.address().port;
 async function request(route,{token,method='GET',body,headers={}}={}){
  const r=await fetch(origin+route,{method,headers:{...headers,...(token?{Authorization:'Bearer '+token}:{}),...(body&&!(body instanceof FormData)?{'Content-Type':'application/json'}:{})},body:body?(body instanceof FormData?body:JSON.stringify(body)):undefined});
  return {status:r.status,data:await r.json(),headers:r.headers};
 }
 function expect(r,status){assert.equal(r.status,status,JSON.stringify(r.data));count++;return r.data;}
 async function login(role){return expect(await request('/api/auth/login',{method:'POST',body:{email:role+'@example.test',password:pw}}),200).token;}
 const admin=await login('admin'),citizen=await login('citizen'),officer=await login('field_officer'),finance=await login('finance_officer'),other=await login('field_officer_2');
 expect(await request('/api/auth/me',{token:admin}),200);
 expect(await request('/api/admin/stats',{token:citizen}),403);
 expect(await request('/api/finance',{token:citizen}),403);
 expect(await request('/api/workforce',{token:officer}),200);
 expect(await request('/api/performance?period=2026-11',{token:finance}),200);
 expect(await request('/api/issues'),401);
 const paged=expect(await request('/api/issues?view=page&limit=1',{token:citizen}),200);assert.equal(paged.limit,1);assert.ok(Array.isArray(paged.issues));
 expect(await request('/api/issues',{token:citizen,headers:{Origin:'https://evil.example'}}),403);
 const cors=await request('/api/issues',{token:citizen,headers:{Origin:'http://localhost:5173'}});expect(cors,200);assert.equal(cors.headers.get('access-control-allow-origin'),'http://localhost:5173');
 expect(await request('/api/unknown',{token:citizen}),404);
 const malformed=await fetch(origin+'/api/auth/login',{method:'POST',headers:{'Content-Type':'application/json'},body:'{bad'});assert.equal(malformed.status,400);count++;
 const img=new FormData();img.append('image',new Blob([Buffer.from([255,216,255])],{type:'image/jpeg'}),'bad.jpg');expect(await request('/api/issues',{token:citizen,method:'POST',body:img}),400);
 const issue=(await pool.query("INSERT INTO issues(user_id,category_id,title,description,status) VALUES($1,1,'Synthetic test issue','Demo integration fixture','assigned') RETURNING id",[ids.citizen])).rows[0].id;
 await pool.query('INSERT INTO assignments(issue_id,officer_id,assigned_by) VALUES($1,$2,$3)',[issue,ids.field_officer,ids.admin]);
 await pool.query("INSERT INTO work_orders(issue_id,officer_id,stage,current_revision) VALUES($1,$2,'pending_review',1)",[issue,ids.field_officer]);
 expect(await request('/api/moderation/issues/'+issue+'/hide',{token:admin,method:'PATCH',body:{reason:'Integration test active issue guard'}}),409);
 expect(await request('/api/work-orders/'+issue,{token:other}),404);
 expect(await request('/api/work-orders/'+issue,{token:officer}),200);
 const profile={kind:'permanent',user_id:ids.field_officer,job_title:'Field officer',base:'50000',allowance:'5000'};
 expect(await request('/api/workforce/people',{token:admin,method:'POST',body:profile}),201);
 const person=(await pool.query('SELECT id FROM workforce_people WHERE user_id=$1',[ids.field_officer])).rows[0].id;
 const month=(await pool.query("SELECT to_char(date_trunc('month',now() AT TIME ZONE 'Asia/Colombo')-interval '1 month','YYYY-MM') AS p")).rows[0].p;
 const draft={person_id:person,period:month,overtime:'0',note:'Independent payroll test note'};
 expect(await request('/api/workforce/payroll',{token:finance,method:'POST',body:draft}),409);
 const target={period:month,target_points:5,note:'Test retrospective justification',retrospective:true};
 expect(await request('/api/performance/officers/'+ids.field_officer+'/target',{token:admin,method:'POST',body:{...target,retrospective:false}}),400);
 expect(await request('/api/performance/officers/'+ids.field_officer+'/target',{token:admin,method:'POST',body:target}),201);
 expect(await request('/api/performance/officers/'+ids.field_officer+'/finalize',{token:admin,method:'POST',body:{period:month,quality_score:0,review_note:'No closed case; integration review'}}),201);
 const pair=await Promise.all([request('/api/workforce/payroll',{token:finance,method:'POST',body:draft}),request('/api/workforce/payroll',{token:finance,method:'POST',body:draft})]);
 assert.deepEqual(pair.map(x=>x.status).sort(),[201,409]);count+=2;
 const worker={kind:'temporary',name:'Synthetic Worker A',job_title:'Road worker',hourly:'500',worker_ref:'WORKER-13'};
 const duplicates=await Promise.all([request('/api/workforce/people',{token:admin,method:'POST',body:worker}),request('/api/workforce/people',{token:admin,method:'POST',body:{...worker,name:'Synthetic Worker B'}})]);
 assert.deepEqual(duplicates.map(x=>x.status).sort(),[201,409]);count+=2;
 const ban={reason:'Synthetic test moderation reason'};
 expect(await request('/api/moderation/users/'+ids.citizen+'/ban',{token:admin,method:'PATCH',body:ban}),200);
 expect(await request('/api/auth/me',{token:citizen}),403);
 expect(await request('/api/moderation/users/'+ids.citizen+'/unban',{token:admin,method:'PATCH',body:ban}),200);
 expect(await request('/api/auth/me',{token:citizen}),401);
 const renewed=await login('citizen');
 expect(await request('/api/auth/logout',{token:renewed,method:'POST'}),200);
 expect(await request('/api/auth/me',{token:renewed}),401);
 // Verify atomic database-backed limiter under concurrent calls.
 const {PgRateStore}=require('../backend/middleware/rateLimits');const store=new PgRateStore('integration');store.init({windowMs:60000});
 const results=await Promise.all(Array.from({length:12},()=>store.increment('same-key')));
 assert.deepEqual(results.map(x=>x.totalHits).sort((a,b)=>a-b),Array.from({length:12},(_,i)=>i+1));count++;
 console.log('PASS: '+count+' HTTP / concurrency assertions against real PostgreSQL. Disposable test records remain in this test database.');
}
main().catch(e=>{console.error(e);process.exitCode=1;}).finally(async()=>{if(server)await new Promise(r=>server.close(r));await pool.end();});
