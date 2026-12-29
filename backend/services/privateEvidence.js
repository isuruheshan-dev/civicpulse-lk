// Private quotations and receipts. Only controllers that have already scoped the
// record to a permitted actor may call exposeEvidence. Never persist a signed URL.
const cloudinary=require('../config/cloudinary');
const marker='authenticated:';
const formatPattern=/^(jpg|jpeg|png|webp)$/;
function storedEvidence(photo){
 const format=photo.format||'jpg'; // New uploads are sanitized to JPEG.
 if(!formatPattern.test(format)||!photo.public_id)throw Error('Invalid evidence metadata');
 return marker+format;
}
function exposeEvidence(row){
 if(!row)return row;
 const {evidence_public_id:publicId,evidence_url:url,...rest}=row;
 if(typeof url==='string'&&url.startsWith(marker)){
   const format=url.slice(marker.length);
   if(!publicId||!formatPattern.test(format))return {...rest,evidence_url:null,evidence_state:'unavailable'};
   return {...rest,evidence_url:cloudinary.utils.private_download_url(publicId,format,{resource_type:'image',type:'authenticated',attachment:false,expires_at:Math.floor(Date.now()/1000)+600}),evidence_state:'private'};
 }
 // Old public CDN links are deliberately not returned unless an explicit local demo override is enabled.
 const allow=process.env.NODE_ENV!=='production'&&process.env.ALLOW_LEGACY_PUBLIC_EVIDENCE==='true';
 return {...rest,evidence_url:allow?url:null,evidence_state:'legacy_public'};
}
module.exports={storedEvidence,exposeEvidence};
