import {chromium} from '@playwright/test';
import {spawnSync} from 'node:child_process';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
const {version}=JSON.parse(await readFile('package.json','utf8')),out=resolve('test-results/launcher-'+version);await mkdir(out,{recursive:true});
const root=resolve('.tmp/launcher-v11-'+Date.now());await mkdir(root,{recursive:true});process.env.TEMP=resolve('.tmp');process.env.TMP=resolve('.tmp');
const tests=[{file:resolve('启动桌面版.cmd'),port:19311},{file:resolve('release',version,'视域-win32-x64/启动桌面版.cmd'),port:19312}],results=[];
for(const [index,test] of tests.entries()){
 const source=await readFile(test.file);if(source.toString('utf8').replaceAll('\r\n','').includes('\n'))throw Error('Launcher has LF-only lines');
 const profile=resolve(root,'profile-'+index),args=['/d','/c',test.file,'--user-data-dir='+profile,'--remote-debugging-port='+test.port,'--remote-debugging-address=127.0.0.1'];
 const launch=()=>{const r=spawnSync('cmd.exe',args,{cwd:'C:/Windows',windowsHide:true,encoding:'utf8',timeout:15000});if(r.status!==0)throw Error('CMD launcher failed: '+r.stdout+' '+r.stderr);};launch();
 let browser;for(let i=0;i<50;i++){try{browser=await chromium.connectOverCDP('http://127.0.0.1:'+test.port);break;}catch{await new Promise(r=>setTimeout(r,200));}}if(!browser)throw Error('CMD did not launch desktop');
 try{const context=browser.contexts()[0],page=context.pages().find(p=>p.url().startsWith('planner://workspace/'))||await context.waitForEvent('page');await page.waitForSelector('.plan-canvas');if(await page.locator('.version-tag').textContent()!==(version.endsWith('.0')?version.slice(0,-2):version))throw Error('Launcher opened old application');launch();await page.waitForTimeout(700);if(context.pages().filter(p=>p.url().startsWith('planner://workspace/')).length!==1)throw Error('Repeated launcher opened duplicate window');await page.screenshot({path:resolve(out,'launcher-'+index+'.png')});results.push({path:test.file,nonProjectCwd:true,crlf:true,singleWindow:true});await page.evaluate(()=>window.desktop.setDirty(false));const client=await browser.newBrowserCDPSession();await client.send('Browser.close').catch(()=>{});}finally{await browser.close().catch(()=>{});}
}
await writeFile(resolve(out,'launcher-report.json'),JSON.stringify({passed:true,results},null,2));console.log('Root and portable CMD launchers passed CRLF, Chinese path, non-project CWD and repeated launch checks');
