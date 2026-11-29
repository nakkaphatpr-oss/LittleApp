const LocalStore=(()=>{
 let db;
 function open(){return db?Promise.resolve(db):new Promise((resolve,reject)=>{const r=indexedDB.open('LittleAppPersonal',1);r.onupgradeneeded=()=>r.result.createObjectStore('journal');r.onsuccess=()=>{db=r.result;db.onversionchange=()=>{db.close();db=null};resolve(db)};r.onerror=()=>reject(r.error);r.onblocked=()=>reject(Error('กรุณาปิดแท็บ LittleApp อื่นแล้วลองใหม่'))})}
 async function read(){const d=await open();return new Promise((resolve,reject)=>{const t=d.transaction('journal','readonly'),r=t.objectStore('journal').get('main');t.oncomplete=()=>resolve(r.result||null);t.onabort=()=>reject(t.error)})}
 return {read};
})();
