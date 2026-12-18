import {readFile} from 'node:fs/promises';
import {resolve,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
process.chdir(resolve(dirname(fileURLToPath(import.meta.url)),'..'));
try{const health=await(await fetch('http://127.0.0.1:5180/health',{signal:AbortSignal.timeout(1500)})).json();if(health.application!=='camera-moni')throw Error('端口不是视域服务，不做操作。');
const token=await readFile('.runtime/server.token','utf8');const result=await fetch('http://127.0.0.1:5180/shutdown',{method:'POST',headers:{Authorization:`Bearer ${token}`},signal:AbortSignal.timeout(1500)});if(!result.ok)throw Error('服务令牌不匹配');console.log('视域本地服务已停止。');}catch(error){console.log('未停止服务：'+error.message);}
