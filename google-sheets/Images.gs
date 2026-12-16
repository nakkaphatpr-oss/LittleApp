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
