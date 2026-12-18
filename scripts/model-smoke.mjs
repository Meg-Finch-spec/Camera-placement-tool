import {chromium} from '@playwright/test';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {unzipSync,strFromU8} from 'fflate';
await mkdir('.tmp',{recursive:true});await mkdir('test-results',{recursive:true});process.env.TEMP=resolve('.tmp');process.env.TMP=resolve('.tmp');
const browser=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true,chromiumSandbox:true});
const page=await browser.newPage({viewport:{width:1600,height:1000},acceptDownloads:true});const errors=[];page.on('pageerror',e=>errors.push(e.message));
await page.goto('http://127.0.0.1:5180');await page.waitForSelector('.plan-canvas');
await page.getByRole('button',{name:'型号',exact:true}).click();await page.getByRole('button',{name:'新增摄像机型号',exact:true}).click();
async function field(label,value){await page.getByLabel(label,{exact:true}).fill(value);await page.getByLabel(label,{exact:true}).press('Tab');}
await field('型号名称','RTEST');await page.getByLabel('型号类型',{exact:true}).selectOption('platform');await field('型号水平视场角','60');await field('型号可见距离','25');await field('型号水平活动范围','270');await field('型号垂直活动范围','80');
await page.getByRole('button',{name:'使用此型号布点',exact:true}).click();
async function clickPoint(x,y){const q=await page.locator('.plan-canvas').evaluate((svg,p)=>{const pt=new DOMPoint(p.x,p.y).matrixTransform(svg.getScreenCTM());return{x:pt.x,y:pt.y};},{x,y});await page.mouse.click(q.x,q.y);}
await clickPoint(450,620);await clickPoint(800,620);await page.waitForFunction(()=>document.querySelector('.canvas-header')?.textContent.includes('已更新'));
if(await page.getByLabel('水平可转动范围',{exact:true}).inputValue()!=='270'||await page.getByLabel('垂直可转动范围',{exact:true}).inputValue()!=='80')throw Error('Per-camera platform movement controls missing');
await page.getByLabel('批量选择 RTEST-1',{exact:true}).check();await page.getByLabel('批量选择 RTEST-2',{exact:true}).check();await page.getByRole('button',{name:'两者都隐藏',exact:true}).click();
async function snapshot(name){const promise=page.waitForEvent('download');await page.getByRole('button',{name:'保存工程',exact:true}).click();const d=await promise;await d.saveAs(`test-results/${name}.cmoni`);return JSON.parse(strFromU8(unzipSync(new Uint8Array(await readFile(`test-results/${name}.cmoni`)))['project.json']));}
let p=await snapshot('models-hidden');let cams=p.cameras.filter(c=>c.number.startsWith('RTEST-'));if(cams.length!==2||cams.some(c=>c.showCoverage||c.showActivity))throw Error('Batch hide failed');
await page.getByRole('button',{name:'两者都显示',exact:true}).click();await field('批量不透明度','30');await page.getByRole('button',{name:'应用到选中点位',exact:true}).click();
p=await snapshot('models-both');cams=p.cameras.filter(c=>c.number.startsWith('RTEST-'));if(cams.some(c=>!c.showCoverage||!c.showActivity||c.opacity!==.3||c.type!=='platform'||c.panRange!==270||c.tiltRange!==80))throw Error('Model defaults or batch settings failed');
await page.screenshot({path:'test-results/models-and-activity.png',fullPage:true});
await page.getByRole('button',{name:'导出方案',exact:true}).click();await page.locator('.export-settings select').selectOption('svg');const promise=page.waitForEvent('download');await page.getByRole('button',{name:'生成并下载'}).click();const d=await promise;await d.saveAs('test-results/models-and-activity.svg');const svg=await readFile('test-results/models-and-activity.svg','utf8');for(const c of cams){if(!svg.includes(`data-activity="${c.id}"`)||!svg.includes(`coverage-${c.id}`))throw Error('Export differs from display');}
await page.locator('.export-settings select').selectOption('pdf');const pdfPromise=page.waitForEvent('download',{timeout:90000});await page.getByRole('button',{name:'生成并下载'}).click();const pdf=await pdfPromise;await pdf.saveAs('test-results/models-and-activity.pdf');
await page.getByRole('button',{name:'关闭对话框'}).click();await page.locator('input[type=file]').nth(1).setInputFiles('test-results/models-both.cmoni');await page.waitForSelector('.busy-overlay',{state:'hidden'});await page.getByRole('button',{name:'图层',exact:true}).click();await page.getByLabel('型号图层 RTEST',{exact:true}).uncheck();await page.screenshot({path:'test-results/models-layer-hidden.png',fullPage:true});
console.log('Model CRUD, per-model numbering, batch flags, opacity, SVG and restore: passed',errors);await writeFile('test-results/models-report.json',JSON.stringify({passed:true,errors},null,2));await browser.close();if(errors.length)process.exit(1);
