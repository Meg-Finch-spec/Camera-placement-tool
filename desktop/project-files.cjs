const fs=require('node:fs/promises');
const path=require('node:path');
const crypto=require('node:crypto');
// Write beside the destination so replacement stays on one filesystem.
async function writeAtomic(file,bytes){
 const temp=path.join(path.dirname(file),'.'+path.basename(file)+'.'+crypto.randomUUID()+'.tmp');
 let handle;
 try{handle=await fs.open(temp,'wx');await handle.writeFile(bytes);await handle.sync();await handle.close();handle=null;
  for(let attempt=0;;attempt++){try{await fs.rename(temp,file);break;}catch(error){if(attempt>=5||!['EPERM','EBUSY','EACCES'].includes(error.code))throw error;await new Promise(resolve=>setTimeout(resolve,25*2**attempt));}}
 }
 finally{if(handle)await handle.close().catch(()=>{});await fs.unlink(temp).catch(()=>{});}
}
const pending=new Map();
function atomicWrite(file,bytes){
 const key=process.platform==='win32'?path.resolve(file).toLowerCase():path.resolve(file);
 const previous=pending.get(key)||Promise.resolve();
 const write=previous.catch(()=>{}).then(()=>writeAtomic(file,bytes));
 const done=write.finally(()=>{if(pending.get(key)===done)pending.delete(key);});
 pending.set(key,done);return done;
}
module.exports={atomicWrite};
