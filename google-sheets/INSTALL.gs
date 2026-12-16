/* Google Sheets projection: canonical JSON is preserved in _Payloads, including
   images, nested entries/closes/charges, undo history and unknown future keys. */
const SheetsModel=(()=>{
 const collections=['accounts','trades','holdings','spotTransactions','plans','reviews','cashFlows','equitySnapshots','spotQuotes','portfolioDefaults','financeAccounts','financeAdjustments','financeSettings','history'];
 const headers=['id','parent_id','account_id','asset_or_symbol','currency','date_or_time','type_or_side','quantity','entry_or_price','exit','fee','amount_or_equity','strategy','layer','note','json_part','json'];
 const tabs=['LA_Info','_Meta','_Payloads','_Commits','_Upload',...collections.map(k=>'LA_'+k),'LA_entries','LA_closes','LA_charges'];
 function textChunks(text,size=25000){const chars=Array.from(text),parts=[];for(let i=0;i<chars.length;i+=size)parts.push(chars.slice(i,i+size).join(''));return parts.length?parts:['']}
 function project(payload){
  if(!payload||!Array.isArray(payload.trades)||!Array.isArray(payload.holdings))throw Error('INVALID_PAYLOAD');
  const out={};
  function add(name,r,parent='') {if(!r||typeof r!=='object')throw Error('INVALID_RECORD');const json=JSON.stringify(r);for(const [i,part] of textChunks(json).entries())(out[name]??=[]).push([r.id??r.key??'',parent,r.accountId??'',r.symbol??r.asset??'',r.currency??'',r.time??r.date??'',r.type??r.side??r.mode??'',r.quantity??'',r.entry??r.price??r.cost??'',r.exit??'',r.fee??'',r.amount??r.equity??r.balance??'',r.strategy??'',r.layer??'',String(r.note??'').slice(0,25000),i,part])}
  for(const k of collections){if(payload[k]!=null&&!Array.isArray(payload[k]))throw Error('INVALID_COLLECTION');out['LA_'+k]=[headers];for(const r of payload[k]||[])add('LA_'+k,r)}
  for(const k of ['entries','closes','charges']){out['LA_'+k]=[headers];for(const t of payload.trades)for(const r of t[k]||[])add('LA_'+k,{...r,accountId:t.accountId,asset:t.asset,currency:t.currency},t.id)}
  return out;
 }
 function cell(v){return {userEnteredValue:typeof v==='number'&&Number.isFinite(v)?{numberValue:v}:typeof v==='boolean'?{boolValue:v}:{stringValue:String(v??'')}}}
 return {collections,headers,tabs,textChunks,project,cell};
})();
if(typeof module!=='undefined')module.exports=SheetsModel;

// Only files created by this bridge in the designated chart folder are served.
const CHART_FOLDER_ID='1csmF198Cvtbn-F3UvN9tIPZNWiOGS18S';
function setupImageFolders(){const lock=LockService.getScriptLock();lock.waitLock(15000);try{chartFolder('before');chartFolder('after')}finally{lock.releaseLock()}}
function chartFolder(stage){
 if(!['before','after'].includes(stage))throw Error('INVALID_IMAGE');
 const root=DriveApp.getFolderById(CHART_FOLDER_ID),name=stage==='before'?'Before':'After',found=root.getFoldersByName(name);
 if(found.hasNext()){const folder=found.next();if(found.hasNext())throw Error('DUPLICATE_IMAGE_FOLDER');return folder}
 return root.createFolder(name);
}
function uploadChart(f){
 if(!['before','after'].includes(f.stage)||! /^[a-zA-Z0-9-]{16,80}$/.test(f.id)||typeof f.data!=='string'||f.data.length>330000||!/^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(f.data))throw Error('INVALID_IMAGE');
 const bytes=Utilities.base64Decode(f.data.split(',')[1]);if(bytes.length<4||bytes.length>250000||(bytes[0]&255)!==255||(bytes[1]&255)!==216||(bytes[2]&255)!==255)throw Error('INVALID_IMAGE');
 const hash=Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,f.data,Utilities.Charset.UTF_8).map(x=>('0'+((x+256)%256).toString(16)).slice(-2)).join('');
 const folder=chartFolder(f.stage),name='LittleApp-'+f.stage+'-'+f.id+'.jpg',existing=folder.getFilesByName(name);let file;
 if(existing.hasNext()){file=existing.next();if(file.getDescription()!=='LittleApp-chart:'+hash)throw Error('IMAGE_ID_CONFLICT')}
 else{file=folder.createFile(Utilities.newBlob(bytes,'image/jpeg',name));file.setDescription('LittleApp-chart:'+hash)}
 return {ok:true,image:{fileId:file.getId(),stage:f.stage}};
}
function readChart(id){
 if(!/^[A-Za-z0-9_-]{10,150}$/.test(id||''))throw Error('IMAGE_NOT_FOUND');
 const file=DriveApp.getFileById(id);if(file.isTrashed()||file.getMimeType()!=='image/jpeg'||file.getSize()>250000||!/^LittleApp-chart:[a-f0-9]{64}$/.test(file.getDescription()))throw Error('IMAGE_NOT_FOUND');
 let allowed=false;const parents=file.getParents();while(parents.hasNext()){const folder=parents.next();if(!['Before','After'].includes(folder.getName()))continue;const roots=folder.getParents();while(roots.hasNext())if(roots.next().getId()===CHART_FOLDER_ID)allowed=true}
 if(!allowed)throw Error('IMAGE_NOT_FOUND');
 return {ok:true,mime:'image/jpeg',data:Utilities.base64Encode(file.getBlob().getBytes())};
}

/* Apps Script V8. Enable advanced Google Sheets API via supplied appsscript.json.
   Script property BRIDGE_TOKEN must match Vercel GOOGLE_SHEETS_BRIDGE_TOKEN.
   Deploy standalone script as you, accessible to Anyone; token gates mutations.
   Never put either secret in the public spreadsheet, repository or browser bundle. */
const BOOK_ID='1Q_-RurDQmXYWWK6PtG5BoA9oqUZiP6yevci8JOB5kgc';
function reply(value){return ContentService.createTextOutput(JSON.stringify(value)).setMimeType(ContentService.MimeType.JSON)}
function book(){return SpreadsheetApp.openById(BOOK_ID)}
function sheet(name){const s=book().getSheetByName(name);if(!s)throw Error('SETUP_REQUIRED');return s}
function values(name){const s=sheet(name);return s.getLastRow()?s.getRange(1,1,s.getLastRow(),s.getLastColumn()).getValues():[]}
function meta(){const r=values('_Meta')[1];return r?{revision:Number(r[0]),time:r[1],requestId:r[2],hash:r[3],start:Number(r[4]),count:Number(r[5]),bytes:Number(r[6])}:{revision:0,count:0}}
function doGet(e){try{if(e.parameter.action==='image')return reply(readChart(e.parameter.id));const m=meta();if(e.parameter.action!=='page')return reply({ok:true,...m});const revision=Number(e.parameter.revision),page=Number(e.parameter.page);if(!Number.isInteger(page)||page<0)throw Error('INVALID_PAGE');const record=values('_Commits').slice(1).find(r=>Number(r[0])===revision);if(!record)throw Error('REVISION_NOT_FOUND');const start=Number(record[4]),count=Number(record[5]),offset=page*20;if(offset>=count)throw Error('INVALID_PAGE');return reply({ok:true,revision,page,parts:sheet('_Payloads').getRange(start+offset,3,Math.min(20,count-offset),1).getValues().map(r=>r[0])})}catch(e){return reply({ok:false,error:String(e.message)})}}
function doPost(e){let lock;try{
 const f=JSON.parse(e.postData.contents),secret=PropertiesService.getScriptProperties().getProperty('BRIDGE_TOKEN');if(!secret||secret.length<32||f.token!==secret)throw Error('UNAUTHORIZED');
 lock=LockService.getScriptLock();if(!lock.tryLock(15000))throw Error('BUSY');const m=meta();
 if(f.action==='auth')return reply({ok:true});
 if(f.action==='imageUpload')return reply(uploadChart(f));
 if(f.action==='begin'){
  if(!/^[a-zA-Z0-9-]{16,80}$/.test(f.id)||!Number.isInteger(f.parts)||f.parts<1||f.parts>32||!Number.isInteger(f.revision)||f.revision!==m.revision)throw Error('REVISION_CONFLICT');
  const s=sheet('_Upload');s.clearContents();s.getRange(1,1,1,4).setValues([[f.id,f.revision,f.parts,new Date().toISOString()]]);return reply({ok:true});
 }
 const upload=values('_Upload'),u=upload[0];if(!u||u[0]!==f.id)throw Error('UPLOAD_REPLACED');
 if(Number(u[1])!==m.revision)throw Error('REVISION_CONFLICT');
 if(f.action==='part'){
  if(!Number.isInteger(f.index)||f.index<0||f.index>=Number(u[2])||typeof f.data!=='string'||f.data.length>500000||!/^[A-Za-z0-9+/=]+$/.test(f.data))throw Error('INVALID_CHUNK');
  const parts=SheetsModel.textChunks(f.data,30000),s=sheet('_Upload'),start=2+f.index*17;ensure(s,start+17,4);s.getRange(start,1,17,4).clearContent();s.getRange(start,1,parts.length,4).setValues(parts.map((v,i)=>[f.id,f.index,i,v]));return reply({ok:true});
 }
 if(f.action!=='commit')throw Error('INVALID_ACTION');
 const encoded=[];for(let i=0;i<Number(u[2]);i++){const rows=upload.slice(1).filter(r=>r[0]===f.id&&Number(r[1])===i).sort((a,b)=>a[2]-b[2]);if(!rows.length||rows.some((r,j)=>Number(r[2])!==j))throw Error('MISSING_CHUNK');encoded.push(rows.map(r=>r[3]).join(''))}
 const zipped=encoded.join(''),bytes=Utilities.ungzip(Utilities.newBlob(Utilities.base64Decode(zipped),'application/gzip')).getBytes();if(bytes.length>8000000)throw Error('PAYLOAD_TOO_LARGE');const raw=Utilities.newBlob(bytes).getDataAsString('UTF-8'),payload=JSON.parse(raw),projections=SheetsModel.project(payload);
 const revision=m.revision+1,time=new Date().toISOString(),hash=Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,raw,Utilities.Charset.UTF_8).map(x=>('0'+((x+256)%256).toString(16)).slice(-2)).join(''),parts=SheetsModel.textChunks(zipped,30000),rawSheet=sheet('_Payloads'),start=rawSheet.getLastRow()+1,record=[revision,time,f.id,hash,start,parts.length,bytes.length];
 const requests=[];
 function resize(s,rows,cols){if(rows>s.getMaxRows())requests.push({appendDimension:{sheetId:s.getSheetId(),dimension:'ROWS',length:rows-s.getMaxRows()}});if(cols>s.getMaxColumns())requests.push({appendDimension:{sheetId:s.getSheetId(),dimension:'COLUMNS',length:cols-s.getMaxColumns()}})}
 function put(s,row,rows){resize(s,row+rows.length,Math.max(...rows.map(r=>r.length)));requests.push({updateCells:{start:{sheetId:s.getSheetId(),rowIndex:row,columnIndex:0},rows:rows.map(r=>({values:r.map(SheetsModel.cell)})),fields:'userEnteredValue'}})}
 for(const [name,rows] of Object.entries(projections)){const s=sheet(name);requests.push({updateCells:{range:{sheetId:s.getSheetId()},fields:'userEnteredValue'}});put(s,0,rows)}
 put(rawSheet,start-1,parts.map((p,i)=>[revision,i,p]));put(sheet('_Commits'),sheet('_Commits').getLastRow(),[record]);put(sheet('_Meta'),1,[record]);
 // One atomic batch commits the public tables and the canonical payload together.
 Sheets.Spreadsheets.batchUpdate({requests},BOOK_ID);return reply({ok:true,revision,hash});
 }catch(e){return reply({ok:false,error:String(e.message)})}finally{if(lock&&lock.hasLock())lock.releaseLock()}}
function ensure(s,rows,cols){if(rows>s.getMaxRows())s.insertRowsAfter(s.getMaxRows(),rows-s.getMaxRows());if(cols>s.getMaxColumns())s.insertColumnsAfter(s.getMaxColumns(),cols-s.getMaxColumns())}
function setup(){
 const b=book();for(const name of SheetsModel.tabs){let s=b.getSheetByName(name);if(!s)s=b.insertSheet(name);if(!s.getLastRow()){const headers=name==='_Payloads'?['revision','part','gzip_base64']:['_Meta','_Commits'].includes(name)?['revision','saved_at_utc','request_id','sha256','payload_start_row','payload_parts','bytes']:name==='_Upload'?['upload_id','revision','parts','time']:name==='LA_Info'?['LittleApp Google Sheets database','รายละเอียด']:SheetsModel.headers;s.getRange(1,1,1,headers.length).setValues([headers]);s.setFrozenRows(1)}
 }
 // setup does not create a commit or fabricate empty migrated financial records.
}
