import {chromium} from '@playwright/test';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
await mkdir('.tmp',{recursive:true});process.env.TEMP=resolve('.tmp');process.env.TMP=resolve('.tmp');
const browser=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true,chromiumSandbox:true});
const page=await browser.newPage({viewport:{width:1600,height:1000}});const errors=[];page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')console.log('console error:',m.text().slice(0,250));});
await page.goto('http://127.0.0.1:5173');await page.waitForSelector('.plan-canvas');
const result=await page.evaluate(async (base64)=>{
 const {openPdf,pdfPlan,parseDwg}=await import('/src/importers.ts');
 const bytes=Uint8Array.from(atob(base64),c=>c.charCodeAt(0));
 const doc=await openPdf(bytes.buffer),text=await (await doc.getPage(2)).getTextContent();
 const plan=await pdfPlan(doc,1,'导出方案.pdf');await doc.destroy();
 return {image:plan.image,pages:2,text:text.items.map(x=>x.str).join(' ')};
},(await readFile('test-results/export.pdf')).toString('base64'));
await writeFile('test-results/pdf-render.png',Buffer.from(result.image.split(',')[1],'base64'));
console.log('PDF Chinese searchable text:',result.text.slice(0,250));
if(!result.text.includes('摄像头配置清单'))throw Error('PDF Chinese text missing');
for(const y of ['2000','2018']){
 await page.locator('input[type=file]').first().setInputFiles(`test-results/fixtures/example_${y}.dwg`);
 await page.waitForSelector('.busy-overlay',{state:'hidden',timeout:90000});
 console.log('DWG',y,'modal:',await page.locator('.modal').allTextContents(),'toast:',await page.locator('.toast').allTextContents());
 const shapeCount=await page.locator('.plan-canvas>g path').count();console.log('DWG visible path count:',shapeCount);
 if(await page.getByRole('dialog',{name:'建立准确的图纸比例'}).count())await page.getByRole('button',{name:'关闭对话框'}).click();
 await page.screenshot({path:`test-results/dwg-${y}.png`,fullPage:true});
}
// OCR uses a generated, non-sensitive ratio image. No outbound requests are required.
const ocr=await page.evaluate(async()=>{const {recognizeScale}=await import('/src/importers.ts');const canvas=document.createElement('canvas');canvas.width=1200;canvas.height=260;const ctx=canvas.getContext('2d');ctx.fillStyle='white';ctx.fillRect(0,0,1200,260);ctx.fillStyle='black';ctx.font='72px Arial';ctx.fillText('FLOOR PLAN   SCALE 1:100',40,145);return recognizeScale(canvas.toDataURL(),()=>{});});
console.log('Local OCR result:',ocr);if(!ocr.some(x=>x.detail.includes('1:100')))throw Error('OCR ratio missing');
console.log('browser errors:',errors);await browser.close();if(errors.length)process.exit(1);
