function createChartPicker(stages,prefix,errorId){
 let generation=0,changed=false;let refs={},pending={},versions={};
 const key=s=>s==='before'?'chartBefore':'chartAfter';
 const url=r=>'/api/journal?action=image&id='+encodeURIComponent(r.fileId);
 const bytesFromDataUrl=data=>Math.max(0,Math.floor((data.split(',')[1]||'').length*3/4));
 const size=n=>{n=Number(n)||0;return n<1024?n+' B':n<1048576?(n/1024).toFixed(n<10240?1:0)+' KB':(n/1048576).toFixed(1)+' MB'};
 const label=s=>s==='before'?'Before · ก่อนเข้า':'After · หลังออก';
 function gallery(r){return '<div class="chart-pair">'+stages.map(s=>{const ref=r[key(s)];return '<figure><figcaption>'+label(s)+'</figcaption>'+(ref?'<a href="'+url(ref)+'" target="_blank" rel="noopener" aria-label="เปิดกราฟ '+s+' ขนาดใหญ่"><img src="'+url(ref)+'" loading="lazy" alt="กราฟ '+s+'"><span>เปิดรูปขนาดใหญ่ ↗</span></a>'+(ref.bytes?'<small class="muted">Google Drive · '+size(ref.bytes)+'</small>':''):'<p class="muted">ยังไม่มีรูป</p>')+'</figure>'}).join('')+'</div>'}
 function open(r){generation++;changed=false;refs={before:r.chartBefore||null,after:r.chartAfter||null};pending={};versions={before:0,after:0};return '<div class="chart-pair">'+stages.map(s=>'<section><label>'+label(s)+'<input type="file" id="'+prefix+'chart-'+s+'" accept="image/*"></label><div id="'+prefix+'chart-preview-'+s+'"></div><button type="button" class="text-button" id="'+prefix+'chart-remove-'+s+'">นำรูป '+s+' ออกจากบันทึก</button></section>').join('')+'</div><p>เลือกรูปจาก iPhone หรือคอมพิวเตอร์ได้โดยตรง · LittleApp จะย่อด้านยาวไม่เกิน 1440 px และบีบเป็น JPEG ประมาณไม่เกิน 235 KB ก่อนฝากไฟล์จริงไว้ใน Google Drive</p>'}
 function preview(s){const p=pending[s],src=p?.data||(refs[s]?url(refs[s]):'');$('#'+prefix+'chart-remove-'+s).hidden=!src;let meta='';if(p?.data)meta='<small class="muted">ต้นฉบับ '+size(p.originalBytes)+' → '+size(p.compressedBytes)+' · '+p.width+'×'+p.height+' px · พร้อมอัปโหลดไป Google Drive</small>';else if(refs[s]?.fileId)meta='<small class="muted">เก็บใน Google Drive'+(refs[s].bytes?' · '+size(refs[s].bytes):'')+'</small>';$('#'+prefix+'chart-preview-'+s).innerHTML=src?'<a href="'+src+'" target="_blank" rel="noopener"><img src="'+src+'" alt="กราฟ '+s+' ที่เลือก"></a>'+meta:'<p class="muted">ยังไม่มีรูป</p>'}
 function bind(){for(const s of stages){preview(s);$('#'+prefix+'chart-'+s).onchange=e=>read(e,s);$('#'+prefix+'chart-remove-'+s).onclick=()=>{changed=true;$(errorId).textContent='';versions[s]++;pending[s]=null;refs[s]=null;$('#'+prefix+'chart-'+s).value='';preview(s)}}}
 async function read(e,s){const file=e.target.files[0];if(!file)return;const session=generation,version=++versions[s];if(!file.type.startsWith('image/')||file.size>12*1024*1024){pending[s]=null;preview(s);$(errorId).textContent='ใช้ไฟล์รูปภาพขนาดไม่เกิน 12 MB';return}const objectUrl=URL.createObjectURL(file);pending[s]={busy:true};$(errorId).textContent='กำลังย่อและบีบรูป '+s+'…';
 try{const img=new Image();await new Promise((resolve,reject)=>{img.onload=resolve;img.onerror=reject;img.src=objectUrl});let scale=Math.min(1,1440/Math.max(img.width,img.height)),quality=.82,encoded='',compressed=Infinity,finalW=0,finalH=0;const canvas=document.createElement('canvas');
  for(let i=0;i<12;i++){finalW=Math.max(1,Math.round(img.width*scale));finalH=Math.max(1,Math.round(img.height*scale));canvas.width=finalW;canvas.height=finalH;const c=canvas.getContext('2d');if(!c)throw Error('CANVAS_UNAVAILABLE');c.fillStyle='#fff';c.fillRect(0,0,finalW,finalH);c.drawImage(img,0,0,finalW,finalH);encoded=canvas.toDataURL('image/jpeg',quality);compressed=bytesFromDataUrl(encoded);if(compressed<=235000)break;if(quality>.58)quality-=.08;else scale*=.82}
  if(compressed>245000)throw Error('ภาพยังใหญ่เกินไปหลังบีบอัด');
  if(session===generation&&versions[s]===version){changed=true;pending[s]={data:encoded,id:crypto.randomUUID(),originalBytes:file.size,compressedBytes:compressed,width:finalW,height:finalH,mime:'image/jpeg'};preview(s);$(errorId).textContent='รูปพร้อมอัปโหลด · '+size(file.size)+' → '+size(compressed)}
 }catch(error){if(session===generation&&versions[s]===version){pending[s]=null;$(errorId).textContent=error.message==='ภาพยังใหญ่เกินไปหลังบีบอัด'?'ภาพนี้ซับซ้อนเกินไป กรุณาครอปหรือย่อก่อนเลือกใหม่':'อ่านภาพไม่สำเร็จ กรุณาเลือก JPEG, PNG หรือรูปที่ Safari/เบราว์เซอร์เปิดได้'}}
 finally{URL.revokeObjectURL(objectUrl)}}
 function busy(){return stages.some(s=>pending[s]?.busy)}
 async function attach(record){const session=generation;for(const s of stages){if(pending[s]?.data){$(errorId).textContent='กำลังอัปโหลด '+s+' ไป Google Drive…';const p=pending[s],uploaded=await SheetStore.uploadImage(s,p.data,p.id);if(session!==generation)throw Error('ฟอร์มเปลี่ยนแล้ว');refs[s]={...uploaded,provider:'google_drive',bytes:p.compressedBytes,width:p.width,height:p.height,mime:p.mime};pending[s]=null}record[key(s)]=refs[s]}return record}
 function base(ref){if(!changed){refs.before=ref||null;preview('before')}}
 return {gallery,open,bind,busy,attach,base,changed:()=>changed};
}
const ChartImages=createChartPicker(['before','after'],'','#feature-error');
const JournalImage=createChartPicker(['before'],'journal-','#journal-error');
function sourceBefore(id){
 const trade=data.trades.find(t=>t.id===id);
 return trade?.chartBefore||listOf('plans').find(p=>p.id===trade?.planId)?.chartBefore;
}
function bindJournalImage(t,p){
 const box=$('#journal-image');
 box.innerHTML=JournalImage.open({chartBefore:t?.chartBefore||p?.chartBefore});
 const input=box.querySelector('input');
 input.hidden=true;input.style.display='none';
 const choose=document.createElement('button');
 choose.type='button';choose.className='primary';choose.textContent='แนบภาพ Before';
 choose.onclick=()=>input.click();
 input.parentElement.after(choose);
 JournalImage.bind();
}
async function attachJournalImage(next,values,context){
 if(!JournalImage.changed())return;
 const trade=context.tradeId?next.trades.find(t=>t.id===context.tradeId):next.trades.length>data.trades.length?next.trades.at(-1):null;
 const planId=trade?.planId||context.planId||values.linkId;
 const plan=planId?next.plans.find(p=>p.id===planId):!trade?next.plans.at(-1):null;
 const record=(trade?.chartBefore||!plan)?trade:plan;
 if(!record)throw Error('ไม่พบรายการที่จะบันทึกรูป');
 await JournalImage.attach(record);
}