import {access,mkdir,open,writeFile} from 'node:fs/promises';
import {spawn} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {resolve,dirname} from 'node:path';
process.chdir(resolve(dirname(fileURLToPath(import.meta.url)),'..'));
const url='http://127.0.0.1:5180';
async function healthy(){try{return (await (await fetch(url+'/health',{signal:AbortSignal.timeout(1000)})).json()).application==='camera-moni';}catch{return false;}}
try{
  await access('dist/index.html');
  if(!await healthy()){
    await mkdir('.runtime',{recursive:true});const logfile=await open('.runtime/server.log','a');
    const child=spawn(process.execPath,['scripts/serve.mjs'],{cwd:process.cwd(),detached:true,windowsHide:true,stdio:['ignore',logfile.fd,logfile.fd]});
    child.unref();await writeFile('.runtime/server.pid',String(child.pid));await logfile.close();
    for(let i=0;i<30&&!await healthy();i++)await new Promise(r=>setTimeout(r,200));if(!await healthy())throw Error('服务未能启动，请查看 .runtime/server.log 或检查端口 5180。');
  }
  if(!process.argv.includes('--no-open'))spawn('cmd.exe',['/c','start','',url],{windowsHide:true,stdio:'ignore'}).unref();
  console.log('视域已启动：'+url);
}catch(error){console.error(error.message);console.error('如首次安装，请先 npm install，然后 npm run prepare:assets 和 npm run build。');process.exit(1);}
