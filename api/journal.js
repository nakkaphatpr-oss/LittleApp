const {verify,createPublicKey}=require('node:crypto');
function trusted(req,body){
 try{
  const ts=req.headers['x-device-time'],sig=req.headers['x-device-proof'];
  if(!/^\d{13}$/.test(ts)||Math.abs(Date.now()-Number(ts))>300000||!sig)return false;
  const message=Buffer.from('journal-v1\n'+ts+'\n'+JSON.stringify(body));
  const signature=Buffer.from(sig,'base64');
  return [process.env.LITTLEAPP_DEVICE_PUBLIC_KEY,process.env.LITTLEAPP_IPHONE_PUBLIC_KEY].some(encoded=>{
   if(!encoded)return false;
   try{
    const key=createPublicKey({key:Buffer.from(encoded,'base64url'),type:'spki',format:'der'});
    return key.asymmetricKeyType==='ec'&&key.asymmetricKeyDetails.namedCurve==='prime256v1'&&verify('sha256',message,{key,dsaEncoding:'ieee-p1363'},signature);
   }catch{return false}
  });
 }catch{return false}
}
module.exports=async function handler(req,res){
 res.setHeader('Cache-Control','no-store');res.setHeader('X-Content-Type-Options','nosniff');
 const url=process.env.GOOGLE_SHEETS_WEB_APP_URL,bridge=process.env.GOOGLE_SHEETS_BRIDGE_TOKEN;
 if(!url||!/^https:\/\/script\.google\.com\/macros\/s\/[A-Za-z0-9_-]+\/exec$/.test(url)||!bridge||bridge.length<32)return res.status(503).json({ok:false,error:'SETUP_REQUIRED'});
 try{
  let target=url,options={redirect:'follow',signal:AbortSignal.timeout(55000)};
  if(req.method==='GET'){
   const action=['page','image'].includes(req.query.action)?req.query.action:'meta';const query=new URLSearchParams({action});
   if(action==='page'){for(const k of ['revision','page']){if(!/^\d{1,9}$/.test(String(req.query[k]??'')))return res.status(400).json({ok:false,error:'INVALID_PAGE'});query.set(k,req.query[k])}}
   if(action==='image'){if(!/^[A-Za-z0-9_-]{10,150}$/.test(String(req.query.id||'')))return res.status(400).json({ok:false,error:'INVALID_IMAGE'});query.set('id',req.query.id)}
   target+='?'+query;
  }else if(req.method==='POST'){
   const f=typeof req.body==='string'?JSON.parse(req.body):req.body;
   if(!trusted(req,f))return res.status(403).json({ok:false,error:'DEVICE_REQUIRED'});
   if(!f||!['auth','begin','part','commit','imageUpload'].includes(f.action)||Buffer.byteLength(JSON.stringify(f))>600000)return res.status(400).json({ok:false,error:'INVALID_REQUEST'});
   options={...options,method:'POST',headers:{'Content-Type':'text/plain;charset=utf-8'},body:JSON.stringify({...f,token:bridge})};
  }else return res.status(405).json({ok:false,error:'METHOD_NOT_ALLOWED'});
  const response=await fetch(target,options);if(!response.ok)throw Error('BRIDGE_FAILED');const output=await response.json();
  if(typeof output.ok!=='boolean')throw Error('BRIDGE_FAILED');
  if(!output.ok){const errors=['REVISION_CONFLICT','UPLOAD_REPLACED','MISSING_CHUNK','BUSY','SETUP_REQUIRED','UNAUTHORIZED','INVALID_PAYLOAD','INVALID_COLLECTION','INVALID_RECORD','INVALID_PAGE','INVALID_CHUNK','PAYLOAD_TOO_LARGE','REVISION_NOT_FOUND','INVALID_IMAGE','IMAGE_NOT_FOUND','IMAGE_ID_CONFLICT','DUPLICATE_IMAGE_FOLDER'];return res.status(output.error==='REVISION_CONFLICT'?409:502).json({ok:false,error:errors.includes(output.error)?output.error:'SHEETS_WRITE_FAILED'})}
  if(req.method==='GET'&&req.query.action==='image'){if(output.mime!=='image/jpeg'||typeof output.data!=='string'||output.data.length>334000||!/^[A-Za-z0-9+/]+={0,2}$/.test(output.data))throw Error('INVALID_IMAGE');res.setHeader('Content-Type','image/jpeg');res.setHeader('Content-Disposition','inline');return res.status(200).end(Buffer.from(output.data,'base64'))}
  return res.status(200).json(output);
 }catch{return res.status(502).json({ok:false,error:'SHEETS_UNAVAILABLE'})}
};
