const {Pool}=require('pg');
const production=process.env.NODE_ENV==='production';
const ssl=process.env.DB_SSL==='true'?{rejectUnauthorized:true,...(process.env.DB_SSL_CA?{ca:process.env.DB_SSL_CA.replace(/\\n/g,'\n')}:{})}:false;
if(process.env.DATABASE_URL&&['sslmode','sslcert','sslkey','sslrootcert','ssl'].some(k=>new URL(process.env.DATABASE_URL).searchParams.has(k)))throw Error('Configure TLS using DB_SSL and DB_SSL_CA, not connection URL parameters');
if(production&&!ssl)throw Error('Production PostgreSQL requires DB_SSL=true with a trusted CA');
const pool=new Pool({
 ...(process.env.DATABASE_URL?{connectionString:process.env.DATABASE_URL}:{user:process.env.DB_USER,host:process.env.DB_HOST,database:process.env.DB_NAME,password:process.env.DB_PASSWORD,port:process.env.DB_PORT}),
 ssl,max:10,connectionTimeoutMillis:5000,idleTimeoutMillis:30000
});
pool.on('error',err=>console.error('Idle database connection failed:',err.code||err.name));
module.exports=pool;
