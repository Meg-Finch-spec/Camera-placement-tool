import { mkdir, cp, readdir, access } from 'node:fs/promises';
const paths=[['node_modules/@mlightcad/libredwg-web/wasm','public/cad'],['node_modules/pdfjs-dist/cmaps','public/pdf/cmaps'],['node_modules/pdfjs-dist/standard_fonts','public/pdf/standard_fonts'],['node_modules/pdfjs-dist/wasm','public/pdf/wasm'],['node_modules/tesseract.js-core','public/ocr/core']];
for(const [from,to]of paths){await mkdir(to,{recursive:true});await cp(from,to,{recursive:true});}
await mkdir('public/ocr/lang',{recursive:true});await cp('node_modules/tesseract.js/dist/worker.min.js','public/ocr/worker.min.js');
try{const folder='node_modules/@tesseract.js-data/eng/4.0.0_best_int';for(const f of await readdir(folder))if(f.endsWith('.traineddata.gz'))await cp(`${folder}/${f}`,`public/ocr/lang/${f}`);}catch{console.warn('OCR model missing: npm install @tesseract.js-data/eng');}
await mkdir('public/fonts',{recursive:true});
const localFont='public/fonts/local-simhei.ttf';
try {
  await access(localFont);
} catch {
  try {
    await cp('C:/Windows/Fonts/simhei.ttf', localFont);
  } catch {
    console.warn(`Local Chinese TTF not found. Set up a licensed Chinese TTF at ${localFont} for PDF export.`);
  }
}
console.log('Local CAD, PDF, OCR and font assets prepared.');
