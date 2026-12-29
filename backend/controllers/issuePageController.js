const pool=require('../db');
async function issuePage(req,res){
 const q=req.query;
 const limit=Math.min(100,Math.max(1,Number.parseInt(q.limit,10)||24));
 const page=Math.min(100000,Math.max(1,Number.parseInt(q.page,10)||1));
 const search=typeof q.search==='string'?q.search.trim().slice(0,200):'';
 const status=['submitted','assigned','in_progress','resolved'].includes(q.status)?q.status:'';
 const priority=['low','medium','high'].includes(q.priority)?q.priority:'';
 const category=typeof q.category==='string'?q.category.slice(0,100):'';
 const owner=q.scope==='mine'?req.user.id:null;
 const visibility=req.user.role==='admin'?'TRUE':"i.moderation_status='visible'";
 const order=q.sort==='oldest'?'i.created_at ASC,i.id ASC':q.sort==='priority'?"CASE i.priority WHEN 'high' THEN 3 WHEN 'medium' THEN 2 ELSE 1 END DESC,i.created_at DESC,i.id DESC":'i.created_at DESC,i.id DESC';
 const where=`${visibility} AND ($1='' OR strpos(lower(concat_ws(' ',i.id::text,i.title,i.description,c.name)),lower($1))>0)
 AND ($2='' OR i.status=$2) AND ($3='' OR i.priority=$3) AND ($4='' OR c.name=$4) AND ($5::int IS NULL OR i.user_id=$5)`;
 const args=[search,status,priority,category,owner];
 let client;
 try{
  client=await pool.connect();await client.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');
  const summary=(await client.query(`SELECT count(*)::int AS total,count(*) FILTER(WHERE status='submitted')::int AS submitted,count(*) FILTER(WHERE status='assigned')::int AS assigned,count(*) FILTER(WHERE status='in_progress')::int AS in_progress,count(*) FILTER(WHERE status='resolved')::int AS resolved FROM issues i WHERE ${visibility}`)).rows[0];
  const matches=(await client.query(`SELECT count(*)::int AS total FROM issues i JOIN categories c ON c.id=i.category_id WHERE ${where}`,args)).rows[0].total;
  const rows=(await client.query(`SELECT ${req.user.role==='admin'?'i.*':'i.id,i.user_id,i.category_id,i.title,i.description,i.priority,i.status,i.latitude,i.longitude,i.image_url,i.created_at,i.updated_at'},c.name AS category FROM issues i JOIN categories c ON c.id=i.category_id WHERE ${where} ORDER BY ${order} LIMIT $6 OFFSET $7`,[...args,limit,(page-1)*limit])).rows;
  const categories=(await client.query('SELECT name FROM categories ORDER BY name')).rows.map(x=>x.name);
  await client.query('COMMIT');return res.json({issues:rows,matches,page,limit,summary,categories});
 }catch(e){if(client)await client.query('ROLLBACK').catch(()=>{});console.error('Issue page failed:',e.code||e.name);return res.status(500).json({message:'Unable to load reports'});}
 finally{client?.release();}
}
module.exports={issuePage};
