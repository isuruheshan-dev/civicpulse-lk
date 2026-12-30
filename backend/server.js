require('dotenv').config();
const express=require('express');
const cors=require('cors');
const helmet=require('helmet');
const pool=require('./db');
const {limiter}=require('./middleware/rateLimits');
const {createHealthCheck}=require('./services/healthCheck');
const checkHealth=createHealthCheck(pool);
const {loginLimiter, loginAccountLimiter, registerLimiter, registerAccountLimiter}=require('./middleware/authEntryLimiters');
const production=process.env.NODE_ENV==='production';
const deploymentPending=production&&process.env.DEPLOYMENT_PENDING==='true';
const app=express();
const allowedOrigins=(process.env.ALLOWED_ORIGINS||'http://localhost:5173,http://localhost:4173,http://127.0.0.1:5173,http://127.0.0.1:4173').split(',').map(s=>s.trim()).filter(Boolean);
if(production){
  if(!process.env.JWT_SECRET||Buffer.byteLength(process.env.JWT_SECRET)<32||/^(replace|your_|change_me)/i.test(process.env.JWT_SECRET))throw Error('Set a strong JWT_SECRET (at least 32 bytes)');
  if(!process.env.ALLOWED_ORIGINS||!allowedOrigins.every(s=>{try{return new URL(s).origin===s && s.startsWith('https://');}catch{return false;}}))throw Error('Set exact HTTPS ALLOWED_ORIGINS');
  if(!process.env.FRONTEND_URL||!allowedOrigins.includes(process.env.FRONTEND_URL))throw Error('FRONTEND_URL must match an allowed origin');
}
if(!process.env.JWT_SECRET)throw Error('Set JWT_SECRET in backend/.env');
const hops=Number(process.env.TRUST_PROXY_HOPS||0);
if(!Number.isInteger(hops)||hops<0||hops>5)throw Error('Invalid TRUST_PROXY_HOPS');
app.set('trust proxy',hops||false);
app.disable('x-powered-by');
app.use(helmet({strictTransportSecurity:production?{maxAge:31536000}:false}));
app.use((req,res,next)=>{
  if(req.headers.origin&&!allowedOrigins.includes(req.headers.origin))return res.status(403).json({message:'Origin not allowed'});
  next();
});
app.use(cors({origin:(origin,cb)=>cb(null,!origin||allowedOrigins.includes(origin))}));
app.use('/api',(req,res,next)=>{
  res.set('Cache-Control','no-store');
  if(deploymentPending)return res.status(503).json({message:'CivicPulse LK deployment is being configured'});
  next();
});
app.use(express.json({limit:'100kb'}));
app.use('/api',limiter('api-ip',600));
app.use('/api/auth/login',loginLimiter,loginAccountLimiter);
app.use('/api/auth/register',registerLimiter,registerAccountLimiter);
for(const [path,route] of Object.entries({
  issues:'issueRoutes',auth:'authRoutes',admin:'adminRoutes',officer:'officerRoutes',
  'work-orders':'workOrderRoutes',finance:'financeRoutes',workforce:'workforceRoutes',
  completions:'completionRoutes',performance:'performanceRoutes',moderation:'moderationRoutes',appeals:'appealsRoutes'
})) app.use('/api/'+path,require('./routes/'+route));
app.use('/api/auth',require('./routes/authExtrasRoutes'));
app.get('/',(req,res)=>res.json({message:deploymentPending?'CivicPulse LK API is preparing for launch':'CivicPulse LK API is running'}));
// Platform health probes share an ingress address and must not exhaust a per-IP HTTP quota.
app.get('/health',async(req,res)=>{res.set('Cache-Control','no-store');const ok=await checkHealth();res.status(ok?200:503).json({status:ok?'ok':'unavailable'});});
if(!production)app.get('/db-test',async(req,res)=>{try{const result=await pool.query('SELECT NOW()');res.json({message:'Database connected successfully',databaseTime:result.rows[0].now});}catch{res.status(503).json({message:'Database connection failed'});}});
app.use((req,res)=>res.status(404).json({message:'Endpoint not found'}));
app.use((err,req,res,next)=>{
  if(res.headersSent)return next(err);
  if(err.type==='entity.too.large')return res.status(413).json({message:'Request body too large'});
  if(err.type==='entity.parse.failed')return res.status(400).json({message:'Invalid JSON'});
  console.error('API middleware failure:',err.code||err.name);
  return res.status(503).json({message:'Service temporarily unavailable'});
});
if(require.main===module){
 const port=Number(process.env.PORT||5000);
 if(!Number.isInteger(port)||port<1||port>65535)throw Error('Invalid PORT');
 const server=app.listen(port,()=>console.log('CivicPulse server running on port '+port));
 const cleanup=setInterval(()=>pool.query('DELETE FROM api_rate_limits WHERE expires_at<now()').catch(e=>console.warn('Rate-limit cleanup:',e.code||e.name)),3600000);cleanup.unref();
 for(const signal of ['SIGTERM','SIGINT'])process.once(signal,()=>{clearInterval(cleanup);server.close(()=>pool.end().finally(()=>process.exit(0)));setTimeout(()=>process.exit(1),10000).unref();});
}
module.exports=app;
