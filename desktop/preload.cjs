const {contextBridge,ipcRenderer}=require('electron');
contextBridge.exposeInMainWorld('desktop',{
 bindProject:(id,path)=>ipcRenderer.invoke('project:bind',{id,path}),
 openProject:()=>ipcRenderer.invoke('project:open'),
 saveProject:args=>ipcRenderer.invoke('project:save',args),
 showLog:()=>ipcRenderer.invoke('app:log'),
 setDirty:dirty=>ipcRenderer.send('project:dirty',Boolean(dirty)),
 onCloseRequested:callback=>{const handler=()=>Promise.resolve(callback()).catch(()=>ipcRenderer.send('project:closed',{ok:false,dirty:true}));ipcRenderer.on('project:flush',handler);return()=>ipcRenderer.removeListener('project:flush',handler);},
 finishClose:(ok,dirty)=>ipcRenderer.send('project:closed',{ok,dirty})
});
