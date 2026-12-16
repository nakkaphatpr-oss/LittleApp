const SheetStore=(()=>{
 let device=null;
 async function deviceKey(){
  const register=location.hash==='#register-device';
  const pair=await new Promise((resolve,reject)=>{
   const open=indexedDB.open('LittleAppDevice',1);
   open.onupgradeneeded=()=>open.result.createObjectStore('keys');
   open.onerror=()=>reject(open.error);
   open.onsuccess=async()=>{
    const db=open.result;
    try{
     const candidate=register?await crypto.subtle.generateKey({name:'ECDSA',namedCurve:'P-256'},false,['sign','verify']):null;
     const tx=db.transaction('keys',register?'readwrite':'readonly'),keys=tx.objectStore('keys'),q=keys.get('signing');
     q.onsuccess=()=>{if(!q.result&&candidate)keys.add(candidate,'signing')};
     tx.oncomplete=()=>{db.close();resolve(q.result||candidate)};
     tx.onabort=()=>{db.close();reject(tx.error)};
    }catch(e){db.close();reject(e)}
   }
  });
  if(register&&pair){
   const pub=btoa(binary(new Uint8Array(await crypto.subtle.exportKey('spki',pair.publicKey)))).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'');
   document.querySelector('#registration-code')?.remove();const el=document.createElement('p');el.id='registration-code';el.style.overflowWrap='anywhere';el.textContent='รหัสอุปกรณ์สาธารณะ ';
   const code=document.createElement('span');code.textContent=pub;code.style.userSelect='all';code.style.webkitUserSelect='all';
   const copy=document.createElement('button');copy.type='button';copy.textContent='คัดลอกรหัส';
   copy.onclick=async()=>{try{await navigator.clipboard.writeText(pub);copy.textContent='คัดลอกแล้ว'}catch{const range=document.createRange();range.selectNodeContents(code);const selection=window.getSelection();selection.removeAllRanges();selection.addRange(range);copy.textContent='เลือกคัดลอกจากเมนู'}};
   el.append(code,document.createElement('br'),copy);document.querySelector('#cloud-status').after(el);
  }
  return pair;
 }
 async function proof(body){
  if(!device)throw Error(messages.DEVICE_REQUIRED);
  const ts=String(Date.now()),bytes=new TextEncoder().encode('journal-v1\n'+ts+'\n'+JSON.stringify(body));
  const sig=await crypto.subtle.sign({name:'ECDSA',hash:'SHA-256'},device.privateKey,bytes);
  return {'X-Device-Time':ts,'X-Device-Proof':btoa(binary(new Uint8Array(sig)))};
 }
 const messages={SETUP_REQUIRED:'ยังไม่ได้เชื่อม Google Sheets — ต้องตั้ง Apps Script และ Vercel ก่อน',DEVICE_REQUIRED:'เครื่องนี้มีสิทธิ์อ่านอย่างเดียว',REVISION_CONFLICT:'REVISION_CONFLICT · ข้อมูลเปลี่ยนแล้ว กรุณาโหลดล่าสุด',UPLOAD_REPLACED:'มีการอัปโหลดอื่นเริ่มก่อนบันทึกเสร็จ กรุณาโหลดล่าสุด',SHEETS_UNAVAILABLE:'ติดต่อ Google Sheets ไม่สำเร็จ กรุณาโหลดล่าสุดก่อนลองใหม่'};
 async function request(body,query=''){const r=await fetch('/api/journal'+query,{method:body?'POST':'GET',headers:body?{'Content-Type':'application/json',...await proof(body)}:{},...(body?{body:JSON.stringify(body)}:{}),cache:'no-store'});const v=await r.json();if(!r.ok||!v.ok)throw Error(messages[v.error]||v.error||'Google Sheets ไม่ตอบกลับ');return v}
 function binary(bytes){let s='';for(let i=0;i<bytes.length;i+=16384)s+=String.fromCharCode(...bytes.subarray(i,i+16384));return s}
 async function digest(text){return [...new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(text)))].map(v=>v.toString(16).padStart(2,'0')).join('')}
 async function read(){
  device=null;
  try{device=await deviceKey()}catch{device=null}
  if(device){try{await request({action:'auth'})}catch(e){device=null;if(e.message!==messages.DEVICE_REQUIRED)throw e}}
  const status=document.querySelector('#account-email');
  status.textContent=device?'บันทึกได้จากเครื่องนี้ · Google Sheets':'อ่านอย่างเดียว · Google Sheets';
  document.querySelector('#sheet-migrate').hidden=!device;
  const m=await request();if(m.revision===0)return {payload:{trades:[],holdings:[]},revision:0};if(!Number.isInteger(m.count)||m.count<1||m.count>500)throw Error('INVALID_MANIFEST');let encoded='';for(let p=0;p<Math.ceil(m.count/20);p++){const v=await request(null,'?action=page&revision='+m.revision+'&page='+p);if(v.revision!==m.revision||v.page!==p)throw Error('INVALID_REVISION');encoded+=v.parts.join('')}
 const raw=await new Response(new Blob([Uint8Array.from(atob(encoded),c=>c.charCodeAt(0))]).stream().pipeThrough(new DecompressionStream('gzip'))).text();if(await digest(raw)!==m.hash)throw Error('ข้อมูลในชีตไม่ตรง checksum กรุณาตรวจประวัติ');return {payload:JSON.parse(raw),revision:m.revision,hash:m.hash}}
 async function write(payload,revision){if(!device)throw Error(messages.DEVICE_REQUIRED);if(typeof CompressionStream==='undefined')throw Error('กรุณาใช้ Chrome, Edge, Firefox หรือ Safari รุ่นปัจจุบัน');const raw=JSON.stringify(payload);if(new TextEncoder().encode(raw).length>8000000)throw Error('ข้อมูลเกิน 8 MB กรุณาลดภาพแนบ');const hash=await digest(raw);const bytes=new Uint8Array(await new Response(new Blob([raw]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer()),encoded=btoa(binary(bytes)),id=crypto.randomUUID(),parts=Math.ceil(encoded.length/500000);
 await request({action:'begin',id,revision,parts});for(let i=0;i<parts;i++)await request({action:'part',id,index:i,data:encoded.slice(i*500000,(i+1)*500000)});const result=await request({action:'commit',id});if(result.hash!==hash||result.revision!==revision+1)throw Error('Google Sheets ยืนยันข้อมูลไม่ตรง กรุณาโหลดล่าสุด');return result.revision}
 async function uploadImage(stage,data,id){if(!device)throw Error(messages.DEVICE_REQUIRED);const r=await request({action:"imageUpload",stage,data,id});if(!r.image||r.image.stage!==stage||!/^[A-Za-z0-9_-]{10,150}$/.test(r.image.fileId))throw Error("อัปโหลดภาพไม่สำเร็จ");return r.image}
 return {read,write,uploadImage,canWrite:()=>!!device};
})();
