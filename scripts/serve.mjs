import http from 'node:http';
import {createReadStream} from 'node:fs';
import {stat,mkdir,writeFile} from 'node:fs/promises';
import {randomBytes} from 'node:crypto';
import {resolve,extname,sep} from 'node:path';
const root=resolve('dist'),port=Number(process.env.PORT||5180);
await mkdir('.runtime',{recursive:true});const token=randomBytes(32).toString('hex');
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.mjs':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.wasm':'application/wasm','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.jpg':'image/jpeg','.ttf':'font/ttf','.gz':'application/octet-stream','.bcmap':'application/octet-stream'};
const server=http.createServer(async(req,res)=>{
  if(req.url==='/shutdown'&&req.method==='POST'){
    if(req.headers.authorization!==`Bearer ${token}`){res.writeHead(403);res.end();return;}
    res.writeHead(200);res.end('stopping');server.close();return;
  }
  if(req.url==='/health'){res.writeHead(200,{'Content-Type':'application/json'});res.end('{"application":"camera-moni","version":"1.0.0"}');return;}
  try{const pathname=decodeURIComponent(new URL(req.url,'http://localhost').pathname);let file=resolve(root,'.'+pathname);if(file!==root&&!file.startsWith(root+sep)){res.writeHead(403);res.end();return;}
    if(pathname==='/')file=resolve(root,'index.html');const info=await stat(file);if(!info.isFile())throw Error('not file');
    res.writeHead(200,{'Content-Type':mime[extname(file)]||'application/octet-stream','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','Cache-Control':file.includes(`${sep}assets${sep}`)?'public, max-age=31536000, immutable':'no-cache'});
    createReadStream(file).pipe(res);
  }catch{res.writeHead(404,{'Content-Type':'text/plain; charset=utf-8'});res.end('文件不存在');}
});
server.on('error',error=>{console.error(error.message);process.exit(1);});server.listen(port,'127.0.0.1',async()=>{await writeFile('.runtime/server.token',token);console.log(`视域运行于 http://127.0.0.1:${port}`);});
