const {app,BrowserWindow,protocol,net,Menu,dialog}=require('electron');
const path=require('node:path');const {pathToFileURL}=require('node:url');
protocol.registerSchemesAsPrivileged([{scheme:'planner',privileges:{standard:true,secure:true,supportFetchAPI:true,corsEnabled:true,stream:true,codeCache:true}}]);
app.setName('视域');
const {installHost}=require('./host.cjs');
let window;
const single=app.requestSingleInstanceLock();if(!single)app.quit();
else {
 app.on('second-instance',()=>{if(window){if(window.isMinimized())window.restore();window.show();window.focus();}});
 app.whenReady().then(()=>{
  const root=path.resolve(__dirname,'dist');
  protocol.handle('planner',request=>{
   try{const url=new URL(request.url);if(url.hostname!=='workspace')return new Response('Not found',{status:404});const file=path.resolve(root,'.'+decodeURIComponent(url.pathname==='/'?'/index.html':url.pathname));if(!file.startsWith(root+path.sep))return new Response('Forbidden',{status:403});return net.fetch(pathToFileURL(file).href);}catch{return new Response('Not found',{status:404});}
  });
  window=new BrowserWindow({width:1600,height:1000,minWidth:1120,minHeight:720,backgroundColor:'#f5f7fb',title:'视域 · 摄像机布置与拓扑',icon:path.join(__dirname,'icon.png'),show:false,webPreferences:{preload:path.join(__dirname,'preload.cjs'),contextIsolation:true,nodeIntegration:false,sandbox:true,webSecurity:true}});
  const host=installHost(window);
  window.webContents.setWindowOpenHandler(()=>({action:'deny'}));
  window.webContents.on('will-navigate',(event,url)=>{if(!url.startsWith('planner://workspace/'))event.preventDefault();});
  window.webContents.session.setPermissionRequestHandler((_contents,_permission,callback)=>callback(false));
  // Keep all imported drawings and product assets local, including OCR / CAD runtimes.
  window.webContents.session.webRequest.onBeforeRequest((details,callback)=>callback({cancel:/^https?:/i.test(details.url)}));
  window.webContents.session.on('will-download',(_event,item)=>{item.setSaveDialogOptions({title:'保存方案文件',defaultPath:path.join(app.getPath('downloads'),item.getFilename())});});
  Menu.setApplicationMenu(Menu.buildFromTemplate([{label:'文件',submenu:[{label:'退出',role:'quit'}]},{label:'视图',submenu:[{label:'重新加载',role:'reload'},{label:'放大界面',role:'zoomIn'},{label:'缩小界面',role:'zoomOut'},{label:'还原界面大小',role:'resetZoom'},{type:'separator'},{label:'全屏',role:'togglefullscreen'}]},{label:'帮助',submenu:[{label:'打开运行日志',click:()=>require('electron').shell.showItemInFolder(host.logFile)},{label:'关于视域',click:()=>dialog.showMessageBox(window,{type:'info',title:'视域 '+app.getVersion(),message:'摄像机布置与网络拓扑',detail:'本地桌面应用 · 指北针与方位角 · 可见范围与遮挡 · 产品预设 · 可编辑拓扑\n工程自动保存在本机，建议定期另存 .cmoni 工程包。'})}]}]));
  window.once('ready-to-show',()=>window.show());
  window.loadURL('planner://workspace/index.html').catch(error=>host.log(error.stack||error));
  setTimeout(()=>{if(window&&!window.isDestroyed())window.show();},12000);
 }).catch(error=>{dialog.showErrorBox('视域启动失败',String(error.stack||error));app.quit();});
 app.on('window-all-closed',()=>app.quit());
}
