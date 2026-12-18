import DxfParser from 'dxf-parser';
import type { CadShape, Plan, Point, ScaleCandidate } from './model';
import { uid } from './model';
type Entity = Record<string, any>;
const UNITS:Record<number,number>={1:.0254,2:.3048,4:.001,5:.01,6:1,7:1000};
export function normalizeCad(data:any,name:string):Plan {
  const shapes:CadShape[]=[]; const unknown=new Set<string>();let count=0;
  const blocks=data.blocks||{};
  function walk(entities:Entity[], transform:(p:Point)=>Point=(p)=>p, inherited='0',depth=0){
    if(depth>12)throw new Error('CAD 块嵌套过深，无法安全导入');
    for(const e of entities||[]){
      if(++count>100000)throw new Error('CAD 实体超过 100,000，请先裁剪图纸');
      const layer=e.layer==='0'?inherited:e.layer||inherited;
      const add=(points:Point[],closed=false,text?:string,fontSize?:number)=>{const valid=points.map(transform).filter(p=>Number.isFinite(p.x)&&Number.isFinite(p.y));if(valid.length!==points.length)unknown.add(`${e.type} 含无效顶点`);if(valid.length)shapes.push({id:uid(),layer,points:valid,closed,text,fontSize:Number.isFinite(fontSize)?fontSize:undefined});};
      if(e.type==='INSERT'){
        const block=blocks[e.name];if(!block){unknown.add(`缺失块 ${e.name}`);continue;}
        const a=e.rotation*Math.PI/180||0,sx=e.xScale??1,sy=e.yScale??1,o=block.position||{x:0,y:0};
        const t=(p:Point)=>transform({x:e.position.x+(p.x-o.x)*sx*Math.cos(a)-(p.y-o.y)*sy*Math.sin(a),y:e.position.y+(p.x-o.x)*sx*Math.sin(a)+(p.y-o.y)*sy*Math.cos(a)});
        walk(block.entities,t,layer,depth+1);
      }else if(e.type==='LINE')add(e.vertices||[]);
      else if(e.type==='LWPOLYLINE'||e.type==='POLYLINE'){
        const vs=e.vertices||[], pts:Point[]=[];
        for(let i=0;i<vs.length;i++){
          const a=vs[i],b=vs[(i+1)%vs.length];pts.push(a);if((i<vs.length-1||e.shape)&&a.bulge&&b){
            const dx=b.x-a.x,dy=b.y-a.y,chord=Math.hypot(dx,dy),sweep=4*Math.atan(a.bulge),r=chord/(2*Math.sin(Math.abs(sweep)/2));if(chord<1e-12)continue;
            const offset=chord*(1-a.bulge*a.bulge)/(4*a.bulge),cx=(a.x+b.x)/2-dy/chord*offset,cy=(a.y+b.y)/2+dx/chord*offset,start=Math.atan2(a.y-cy,a.x-cx);
            const n=Math.max(8,Math.ceil(Math.abs(sweep)*Math.sqrt(Math.max(r,1))*2));for(let j=1;j<n;j++)pts.push({x:cx+r*Math.cos(start+sweep*j/n),y:cy+r*Math.sin(start+sweep*j/n)});
          }
        }add(pts,!!e.shape);
      }else if(e.type==='CIRCLE'||e.type==='ARC'){
        let start=e.type==='CIRCLE'?0:e.startAngle, end=e.type==='CIRCLE'?2*Math.PI:e.endAngle;while(end<start)end+=2*Math.PI;
        const n=Math.max(24,Math.min(4096,Math.ceil((end-start)*Math.sqrt(e.radius)*2)));
        add(Array.from({length:n+1},(_,i)=>({x:e.center.x+e.radius*Math.cos(start+(end-start)*i/n),y:e.center.y+e.radius*Math.sin(start+(end-start)*i/n)})),e.type==='CIRCLE');
      }else if(e.type==='TEXT'||e.type==='MTEXT')add([e.startPoint||e.position||{x:0,y:0}],false,String(e.text||'').replace(/\\P/g,' ').replace(/\\[A-Za-z][^;]*;/g,''),e.textHeight||e.height||10);
      else if(e.type==='ELLIPSE'){
        const major=e.majorAxisEndPoint,r=Math.hypot(major.x,major.y),rotation=Math.atan2(major.y,major.x),start=e.startAngle||0;let end=e.endAngle??Math.PI*2;while(end<=start)end+=Math.PI*2;
        const n=Math.max(48,Math.min(4096,Math.ceil((end-start)*Math.sqrt(r)*2)));
        add(Array.from({length:n+1},(_,i)=>{const a=start+(end-start)*i/n,x=r*Math.cos(a),y=r*e.axisRatio*Math.sin(a);return{x:e.center.x+x*Math.cos(rotation)-y*Math.sin(rotation),y:e.center.y+x*Math.sin(rotation)+y*Math.cos(rotation)};}),end-start>=Math.PI*2-.0001);
      }else if(e.type==='SPLINE'&&!e.rational&&e.controlPoints?.length&&e.knotValues?.length){
        const ps=e.controlPoints,ks=e.knotValues,degree=e.degreeOfSplineCurve,n=ps.length-1;
        if(degree<1||degree>10||ks.length<ps.length+degree+1){unknown.add('无效 SPLINE');continue;}
        const at=(u:number):Point=>{let k=degree;while(k<n&&u>=ks[k+1])k++;const d=Array.from({length:degree+1},(_,j)=>({...ps[k-degree+j]}));for(let level=1;level<=degree;level++)for(let j=degree;j>=level;j--){const index=k-degree+j,den=ks[index+degree-level+1]-ks[index],a=den?(u-ks[index])/den:0;d[j]={x:d[j-1].x*(1-a)+d[j].x*a,y:d[j-1].y*(1-a)+d[j].y*a};}return d[degree];};
        const count=Math.min(8192,Math.max(64,ps.length*32));add(Array.from({length:count+1},(_,i)=>at(ks[degree]+(ks[n+1]-ks[degree])*i/count)),!!e.closed);
        unknown.add('SPLINE 已离散化，请校核曲线精度');
      }
      else if(e.type==='SOLID'||e.type==='3DFACE')add(e.points||e.vertices||[],true);
      else if(e.type==='DIMENSION'&&blocks[e.block])walk(blocks[e.block].entities,transform,layer,depth+1);
      else unknown.add(e.type);
    }
  }const model=(data.entities||[]).filter((e:Entity)=>!e.inPaperSpace);walk(model.length?model:data.entities);if(model.length!==(data.entities||[]).length)unknown.add('布局空间未导入，仅显示模型空间');
  if(!shapes.length)throw new Error('图纸没有可显示的二维实体');
  const all=shapes.flatMap(s=>s.points).filter(p=>Number.isFinite(p.x)&&Number.isFinite(p.y));
  let minX=Infinity,minY=Infinity,maxX=-Infinity,maxY=-Infinity;for(const p of all){minX=Math.min(minX,p.x);minY=Math.min(minY,p.y);maxX=Math.max(maxX,p.x);maxY=Math.max(maxY,p.y);}
  const factor=1000/Math.max(maxX-minX,maxY-minY,1);const pad=60;
  for(const s of shapes){s.points=s.points.map(p=>({x:(p.x-minX)*factor+pad,y:(maxY-p.y)*factor+pad}));if(s.fontSize)s.fontSize*=factor;}
  const unit=Number(data.header?.$INSUNITS||0),metres=UNITS[unit];
  return {name,width:(maxX-minX)*factor+pad*2,height:(maxY-minY)*factor+pad*2,shapes,hiddenLayers:[],opacity:.65,candidates:metres?[{value:metres/factor,source:'CAD 单位',detail:`INSUNITS=${unit}，请用已知尺寸复核`}]:[],warnings:[...unknown].length?[`以下实体未显示或未完整处理：${[...unknown].join('、')}。请对照原图校核。`]:[]};
}
export function parseDxf(text:string,name:string):Plan{const data=new DxfParser().parseSync(text);if(!data)throw new Error('DXF 解析失败');return normalizeCad(data,name);}
export async function parseDwg(buffer:ArrayBuffer,name:string):Promise<Plan>{
  const {LibreDwg}=await import('@mlightcad/libredwg-web');const lib=await LibreDwg.create(`${location.origin}/cad`);
  const bytes=lib.dwg_write_dxf(buffer);if(!bytes)throw new Error('DWG 无法转换。该版本或实体可能不受当前解析器支持，请尝试另存为较早 DWG 或 DXF。');
  const plan=parseDxf(new TextDecoder().decode(bytes),name);plan.warnings.unshift('DWG 使用 LibreDWG 本地转换；请校核块、文字及代理实体。');return plan;
}
let pdfModule:Promise<typeof import('pdfjs-dist')>|undefined;
export async function pdfLibrary(){
  if(!pdfModule)pdfModule=import('pdfjs-dist');const pdf=await pdfModule;
  pdf.GlobalWorkerOptions.workerSrc=new URL('pdfjs-dist/build/pdf.worker.min.mjs',import.meta.url).href;return pdf;
}
export async function openPdf(buffer:ArrayBuffer){const pdf=await pdfLibrary();const task=pdf.getDocument({data:buffer,cMapUrl:'/pdf/cmaps/',cMapPacked:true,standardFontDataUrl:'/pdf/standard_fonts/',wasmUrl:'/pdf/wasm/'});const document=await task.promise;return Object.assign(document,{destroy:()=>task.destroy()});}
export async function pdfPlan(doc:any,pageNum:number,name:string):Promise<Plan>{
  const page=await doc.getPage(pageNum),view=page.getViewport({scale:1});
  const factor=Math.min(2,2200/Math.max(view.width,view.height)),viewport=page.getViewport({scale:factor});
  const canvas=document.createElement('canvas');canvas.width=Math.ceil(viewport.width);canvas.height=Math.ceil(viewport.height);
  await page.render({canvasContext:canvas.getContext('2d')!,canvas,viewport}).promise;
  const texts=await page.getTextContent();const text=texts.items.map((x:any)=>x.str||'').join(' ');const candidates=ratioCandidates(text,factor);
  return {name:`${name} · 第 ${pageNum} 页`,width:canvas.width,height:canvas.height,image:canvas.toDataURL('image/png'),shapes:[],hiddenLayers:[],opacity:.75,candidates,warnings:['PDF 作为底图。墙体请描绘；页面上的线条不会自动参与遮挡。']};
}
export function ratioCandidates(text:string,pdfRenderScale?:number):ScaleCandidate[]{
  const found=[...text.matchAll(/1\s*[:：/]\s*(\d{1,5})(?!\d)/g)].map(m=>Number(m[1])).filter(x=>x>=2&&x<=10000);
  return [...new Set(found)].map(n=>({value:pdfRenderScale?n*.0254/72/pdfRenderScale:0,source:'比例文字候选',detail:pdfRenderScale?`识别到 1:${n}。只有原 PDF 未缩放时成立，请核对参考尺寸。`:`识别到 1:${n}；图片没有可靠物理尺寸，请绘制参考线完成标定。`}));
}
export async function imagePlan(file:File):Promise<Plan>{
  const data=await new Promise<string>((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(String(r.result));r.onerror=()=>reject(new Error('文件读取失败'));r.readAsDataURL(file);});
  const image=new Image();await new Promise<void>((resolve,reject)=>{image.onload=()=>resolve();image.onerror=()=>reject(new Error('图片无法解码'));image.src=data;});
  if(image.naturalWidth*image.naturalHeight>40e6)throw new Error('图片超过 4000 万像素，请先缩小');
  return {name:file.name,width:image.naturalWidth,height:image.naturalHeight,image:data,shapes:[],hiddenLayers:[],opacity:.75,candidates:[],warnings:[]};
}
export async function recognizeScale(image:string,onProgress:(progress:number)=>void):Promise<ScaleCandidate[]>{
  const {createWorker}=await import('tesseract.js');const worker=await createWorker('eng',1,{workerPath:'/ocr/worker.min.js',corePath:'/ocr/core',langPath:'/ocr/lang',logger:m=>{if(m.status==='recognizing text')onProgress(m.progress);}});
  try{const {data}=await worker.recognize(image);return ratioCandidates(data.text);}finally{await worker.terminate();}
}
