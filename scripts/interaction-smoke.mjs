import {chromium} from '@playwright/test';
import {mkdir,writeFile,readFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {unzipSync,strFromU8} from 'fflate';
await mkdir('.tmp',{recursive:true});process.env.TEMP=resolve('.tmp');process.env.TMP=resolve('.tmp');
const browser=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true,chromiumSandbox:true});
const context=await browser.newContext({viewport:{width:1600,height:1000},acceptDownloads:true});const page=await context.newPage();
const errors=[];page.on('pageerror',e=>errors.push(e.message));
await page.goto('http://127.0.0.1:5173');await page.waitForSelector('.plan-canvas');
await page.getByRole('button',{name:'新建项目',exact:true}).click();await page.getByRole('button',{name:/空白项目/}).click();
const png=await page.evaluate(()=>{const cv=document.createElement('canvas');cv.width=1000;cv.height=600;const ctx=cv.getContext('2d');ctx.fillStyle='white';ctx.fillRect(0,0,1000,600);ctx.strokeStyle='#8899aa';ctx.strokeRect(20,20,960,560);ctx.font='20px Arial';ctx.fillStyle='#8899aa';ctx.fillText('TEST FLOOR PLAN - 10 m reference',50,70);return cv.toDataURL();});
await writeFile('test-results/fixtures/plan.png',Buffer.from(png.split(',')[1],'base64'));
await page.locator('input[type=file]').first().setInputFiles('test-results/fixtures/plan.png');await page.getByRole('dialog',{name:'建立准确的图纸比例'}).waitFor();
await page.getByRole('button',{name:/绘制比例尺 \/ 两点标定/}).click();
async function point(x,y){return page.locator('.plan-canvas').evaluate((svg,p)=>{const q=new DOMPoint(p.x,p.y).matrixTransform(svg.getScreenCTM());return{x:q.x,y:q.y};},{x,y});}
async function clickAt(x,y){const q=await point(x,y);await page.mouse.click(q.x,q.y);}
await clickAt(100,100);await clickAt(300,100);await page.getByRole('button',{name:'应用比例并重算'}).click();
await page.getByRole('button',{name:'枪机',exact:true}).click();await clickAt(100,300);
for(const [label,value]of [['水平视场角','90'],['最大水平距离','20'],['朝向','90']]){await page.getByLabel(label,{exact:true}).fill(value);await page.getByLabel(label,{exact:true}).press('Tab');}
await page.getByRole('button',{name:'直墙',exact:true}).click();await clickAt(300,100);await clickAt(300,500);
await page.getByRole('button',{name:'曲线墙',exact:true}).click();await clickAt(500,100);await clickAt(600,200);await clickAt(500,300);
await page.getByRole('button',{name:'交换机',exact:true}).click();await clickAt(600,450);
await page.getByRole('button',{name:'走线',exact:true}).click();await clickAt(100,300);await clickAt(600,450);await page.getByRole('button',{name:'完成',exact:true}).click();
await page.getByRole('button',{name:'网络拓扑',exact:true}).click();await page.screenshot({path:'test-results/topology.png',fullPage:true});
await page.getByRole('button',{name:'平面布置',exact:true}).click();
const downloadPromise=page.waitForEvent('download');await page.getByRole('button',{name:'保存工程',exact:true}).click();const download=await downloadPromise;await download.saveAs('test-results/interaction.cmoni');
const project=JSON.parse(strFromU8(unzipSync(new Uint8Array(await readFile('test-results/interaction.cmoni')))['project.json']));
if(Math.abs(project.scale-.05)>.0001||project.cameras.length!==1||project.walls.length!==2||project.routes.length!==1)throw Error('Saved project does not match editing operations');
console.log('Saved project:',{scale:project.scale,cameras:project.cameras.length,walls:project.walls.length,routes:project.routes.length});
await page.getByRole('button',{name:'选择 (V)',exact:false}).count();
await page.getByRole('button',{name:'选择',exact:true}).click();
// Restore the self-contained project through the actual file input.
await page.locator('input[type=file]').nth(1).setInputFiles('test-results/interaction.cmoni');await page.waitForSelector('.busy-overlay',{state:'hidden'});
await page.waitForFunction(()=>document.querySelector('.canvas-header')?.textContent.includes('已更新'));
await page.screenshot({path:'test-results/interaction-plan.png',fullPage:true});
const inputSvgErrors=await page.locator('.plan-canvas path').evaluateAll(ps=>ps.filter(p=>/NaN|Infinity/.test(p.getAttribute('d')||'')).length);if(inputSvgErrors)throw Error('Invalid SVG geometry');
await writeFile('test-results/interaction-report.json',JSON.stringify({scale:project.scale,cameras:1,walls:2,routes:1,errors},null,2));
console.log('Interaction errors:',errors);await browser.close();if(errors.length)process.exit(1);
