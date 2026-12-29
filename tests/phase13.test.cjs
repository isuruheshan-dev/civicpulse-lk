const {test}=require('node:test');
const assert=require('node:assert/strict');
const sharp=require('../backend/node_modules/sharp');
const {sanitizeImage}=require('../backend/services/imageSecurity');
test('valid upload decoded, resized and metadata stripped',async()=>{
 const buffer=await sharp({create:{width:3000,height:100,channels:3,background:'green'}}).png().withMetadata().toBuffer();
 const f={buffer,mimetype:'image/png',originalname:'demo.png'};
 await sanitizeImage(f);const m=await sharp(f.buffer).metadata();
 assert.equal(m.format,'jpeg');assert.equal(m.width,2400);assert.equal(m.exif,undefined);assert.equal(f.mimetype,'image/jpeg');
});
test('corrupt, spoofed and mismatched uploads rejected',async()=>{
 await assert.rejects(sanitizeImage({buffer:Buffer.from([255,216,255]),mimetype:'image/jpeg'}));
 const jpg=await sharp({create:{width:20,height:20,channels:3,background:'red'}}).jpeg().toBuffer();
 await assert.rejects(sanitizeImage({buffer:jpg,mimetype:'image/png'}));
});
test('large decoded dimensions rejected',async()=>{
 const buffer=await sharp({create:{width:5000,height:4100,channels:3,background:'white'}}).png().toBuffer();
 await assert.rejects(sanitizeImage({buffer,mimetype:'image/png'}));
});
test('private evidence is represented by metadata and short-lived authenticated URL',()=>{
 const cloud=require('../backend/config/cloudinary');cloud.config({cloud_name:'test',api_key:'synthetic-key',api_secret:'synthetic-secret'});
 const {storedEvidence,exposeEvidence}=require('../backend/services/privateEvidence');
 const marker=storedEvidence({public_id:'civicpulse/budget-evidence/demo',format:'jpg'});
 assert.equal(marker,'authenticated:jpg');
 const row=exposeEvidence({evidence_url:marker,evidence_public_id:'civicpulse/budget-evidence/demo'});
 const url=new URL(row.evidence_url);
 assert.equal(url.searchParams.get('type'),'authenticated');
 assert.ok(Number(url.searchParams.get('expires_at'))<=Math.floor(Date.now()/1000)+600);
 assert.ok(url.searchParams.get('signature'));assert.equal(row.evidence_public_id,undefined);
});
test('legacy evidence is hidden without explicit demo override',()=>{
 const {exposeEvidence}=require('../backend/services/privateEvidence');
 const old=process.env.ALLOW_LEGACY_PUBLIC_EVIDENCE;delete process.env.ALLOW_LEGACY_PUBLIC_EVIDENCE;
 try{assert.equal(exposeEvidence({evidence_url:'https://example.com/receipt.jpg',evidence_public_id:'abc'}).evidence_url,null);}
 finally{if(old!==undefined)process.env.ALLOW_LEGACY_PUBLIC_EVIDENCE=old;}
});
