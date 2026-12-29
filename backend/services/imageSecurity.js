const sharp=require('sharp');
const allowed={jpeg:'image/jpeg',png:'image/png',webp:'image/webp'};
const maxPixels=20_000_000;
async function sanitizeImage(file){
 const options={limitInputPixels:maxPixels,failOn:'warning',animated:false};
 const src=sharp(file.buffer,options);const meta=await src.metadata();
 if(!allowed[meta.format]||allowed[meta.format]!==file.mimetype||!meta.width||!meta.height||meta.width*meta.height>maxPixels||(meta.pages||1)>1)throw Error('Invalid image');
 const {data,info}=await src.rotate().resize({width:2400,height:2400,fit:'inside',withoutEnlargement:true}).jpeg({quality:85}).toBuffer({resolveWithObject:true});
 if(data.length>5*1024*1024)throw Object.assign(Error('Image too large'),{status:413});
 file.buffer=data;file.mimetype='image/jpeg';file.originalname='photo.jpg';file.size=info.size;
 return file;
}
module.exports={sanitizeImage};
