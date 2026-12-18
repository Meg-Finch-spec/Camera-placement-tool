const {app,ipcMain,dialog,shell}=require('electron');
const fs=require('node:fs');
const fsp=require('node:fs/promises');
const path=require('node:path');
const {atomicWrite}=require('./project-files.cjs');
function installHost(win){
 const logDir=path.join(app.getPath('userData'),'logs');fs.mkdirSync(logDir,{recursive:true});
 const logFile=path.join(logDir,'application.log');
 const log=(message)=>{try{if(fs.existsSync(logFile)&&fs.statSync(logFile).size>2e6)fs.renameSync(logFile,logFile+'.previous');fs.appendFileSync(logFile,new Date().toISOString()+' '+String(message)+'\n');}catch{}};
 const indexFile=path.join(app.getPath('userData'),'project-paths.json');let opened=new Set(),paths={};try{paths=JSON.parse(fs.readFileSync(indexFile,'utf8'));}catch{}
 const persist=async(id,file)=>{paths[id]=file;await atomicWrite(indexFile,Buffer.from(JSON.stringify(paths)));};
 const trusted=e=>e.sender===win.webContents&&e.senderFrame?.url.startsWith('planner://workspace/');
 ipcMain.handle('project:open',async e=>{if(!trusted(e))throw Error('无效来源');const result=await dialog.showOpenDialog(win,{title:'打开视域工程',properties:['openFile'],filters:[{name:'视域工程',extensions:['cmoni']}]});if(result.canceled)return null;const file=result.filePaths[0],stat=await fsp.stat(file);if(stat.size>60e6)throw Error('工程文件超过 60 MB');opened.add(file);return {path:file,bytes:Array.from(await fsp.readFile(file))};});
 ipcMain.handle('project:bind',async(e,v)=>{if(!trusted(e)||typeof v?.id!=='string'||!opened.has(v.path))throw Error('无效工程路径');await persist(v.id,v.path);});
 ipcMain.handle('project:save',async(e,value)=>{if(!trusted(e))throw Error('无效来源');if(!value||typeof value.id!=='string'||typeof value.name!=='string'||!Array.isArray(value.bytes)||value.bytes.length>60e6||value.bytes.some(n=>!Number.isInteger(n)||n<0||n>255))throw Error('工程数据无效');let file=Object.hasOwn(paths,value.id)?paths[value.id]:'';if(value.saveAs||!file){const name=value.name.replace(/[<>:"/\\|?*\x00-\x1f]/g,'_').slice(0,100)||'摄像机方案';const result=await dialog.showSaveDialog(win,{title:value.saveAs?'工程另存为':'保存工程',defaultPath:file||path.join(app.getPath('documents'),name+'.cmoni'),filters:[{name:'视域工程',extensions:['cmoni']}]});if(result.canceled||!result.filePath)return {path:'',canceled:true};file=result.filePath;if(!/\.cmoni$/i.test(file))file+='.cmoni';}try{await atomicWrite(file,Buffer.from(value.bytes));await persist(value.id,file);log('Saved project: '+file);return {path:file};}catch(error){log(error.stack||error);throw Error('无法保存工程：'+error.message);}});
 // Register an opened file only after renderer validation; no arbitrary write path is accepted.
 ipcMain.handle('app:log',e=>{if(trusted(e))shell.showItemInFolder(logFile);});
 let dirty=false,closing=false,waiting=false,timer;
 ipcMain.on('project:dirty',(e,v)=>{if(trusted(e))dirty=!!v;});
 async function decide(ok,hasChanges){clearTimeout(timer);if(!waiting)return;waiting=false;let exit=true;if(!ok||hasChanges){const result=await dialog.showMessageBox(win,{type:ok?'question':'warning',title:'关闭视域',message:ok?'最近编辑已保存在本机恢复区，工程文件还有未保存的修改。':'自动恢复保存未完成。',detail:ok?'选择返回可继续保存工程文件；退出后可在工程管理中恢复本机编辑。':'建议返回并手动保存工程，避免丢失最近修改。',buttons:['返回继续编辑','退出'],defaultId:0,cancelId:0});exit=result.response===1;}if(exit){closing=true;win.close();}}
 ipcMain.on('project:closed',(e,result)=>{if(trusted(e))decide(!!result?.ok,!!result?.dirty);});
 win.on('close',e=>{if(closing)return;e.preventDefault();if(waiting)return;waiting=true;win.webContents.send('project:flush');timer=setTimeout(()=>decide(false,dirty),8000);});
 const failure=(message)=>{log(message);if(!win.isDestroyed())win.show();dialog.showMessageBox(win,{type:'error',title:'视域启动异常',message:'应用未能正常载入。',detail:String(message)+'\n可通过“帮助 → 打开运行日志”查看记录。',buttons:['确定']});};
 win.webContents.on('did-fail-load',(_e,code,description,url)=>{if(code!==-3)failure(description+' ('+code+') '+url);});
 win.webContents.on('render-process-gone',(_e,details)=>failure('界面进程退出：'+details.reason));
 process.on('uncaughtException',error=>{log(error.stack||error);dialog.showErrorBox('视域运行错误',String(error.message||error));});
 process.on('unhandledRejection',error=>log(error?.stack||error));
 log('Started '+app.getVersion());return {logFile,log};
}
module.exports={installHost};
