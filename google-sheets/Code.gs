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
