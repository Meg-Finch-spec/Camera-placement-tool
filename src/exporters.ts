import {cameraLabel,labelOffset,legendBounds,legendEntries,reportSettings,visible} from './workflow';
import {azimuth,display,compass,compassSvg} from './presentation';
import type { Project, Camera } from './model';
import {coverage,theoretical,multiPath,wallPoints,distance,cameraInvalid,wallError} from './geometry';
import {modelVisible,isMovable} from './models';
import {activityRegion} from './activity';
import {reportPages} from './report';
import {download} from './storage';
export const escapeXml=(s:string)=>s.replace(/[<>&"']/g,c=>({'<':'&lt;','>':'&gt;','&':'&amp;','"':'&quot;',"'":'&apos;'}[c]!));
const movingGlyph=(c:Camera,r:number)=>`<g transform="translate(${c.x} ${c.y})"><circle r="${r}" fill="${c.color}" stroke="white" stroke-width="${r/7}"/><circle r="${r*1.2}" fill="none" stroke="${c.color}" stroke-width="1"/><text y="${r*.34}" text-anchor="middle" font-size="${r*.9}" fill="white" font-weight="bold">${c.sequence||1}</text><path d="M0 ${-r*1.65}l${-r*.25} ${r*.35}h${r*.5}Z" fill="${c.color}" transform="rotate(${c.direction})"/></g>`;
export const cameraGlyph=(c:Camera,r=12)=>isMovable(c)?movingGlyph(c,r):`<g transform="translate(${c.x} ${c.y})"><circle r="${r}" fill="white" stroke="${c.color}" stroke-width="${r/7}"/><g transform="rotate(${c.direction-90})"><path d="M${-r*.5} ${-r*.32}h${r*.7}v${r*.64}h${-r*.7}z M${r*.2} ${-r*.2}l${r*.4} ${-r*.25}v${r*.9}l${-r*.4} ${-r*.25}z" fill="${c.color}"/></g>${c.type==='ptz'?`<circle r="${r*1.3}" stroke="${c.color}" fill="none" stroke-width="1" stroke-dasharray="3 2"/>`:''}</g>`;
export type ExportOptions={background:boolean;legend:boolean;monochrome:boolean;title:boolean};
export const defaultExportOptions:ExportOptions={background:true,legend:true,monochrome:false,title:true};
export function buildSvg(project:Project,options=defaultExportOptions){
  const p=structuredClone(project);p.cameras=p.cameras.filter(c=>modelVisible(p,c));if(options.monochrome)p.cameras.forEach(c=>c.color='#303b4c');
  const style=display(p),iconSize=style.iconSize/2,report=reportSettings(p),en=report.language==='en',customLegend=options.legend&&p.legend?.enabled;
  const scale=p.scale||1; const shapes=p.plan.shapes.filter(s=>!p.plan.hiddenLayers.includes(s.layer));
  const activities=new Map(p.cameras.map(c=>[c.id,p.scale&&p.layers.reachable&&c.showActivity!==false?activityRegion(c,scale,p.mode,p.targetHeight):[]]));
  const regions=new Map(p.cameras.map(c=>[c.id,p.scale?coverage(c,p.walls,scale,p.mode,p.targetHeight):[]]));
  let minX=0,minY=0,maxX=p.plan.width,maxY=p.plan.height;
  const expand=(x:number,y:number)=>{minX=Math.min(minX,x);minY=Math.min(minY,y);maxX=Math.max(maxX,x);maxY=Math.max(maxY,y);};
  if(compass(p).visible){const n=compass(p);expand(n.x-n.size,n.y-n.size*1.5);expand(n.x+n.size,n.y+n.size);}
  for(const c of p.cameras){if(!visible(p,{kind:'camera',id:c.id}))continue;expand(c.x+iconSize*2,c.y+iconSize*2);expand(c.x-iconSize*2,c.y-iconSize*2);if(p.layers.labels){const q=labelOffset(p,c);const textWidth=[...cameraLabel(p,c)].reduce((sum,ch)=>sum+(/[\u0000-\u007f]/.test(ch)?.6:1)*style.textSize,0);expand(c.x+q.x,c.y+q.y-style.textSize);expand(c.x+q.x+textWidth,c.y+q.y+style.textSize*.4);}}
  if(customLegend){const l=legendBounds(p);expand(l.x,l.y);expand(l.x+l.w,l.y+l.h);}
  if(p.layers.coverage)for(const m of regions.values())for(const poly of m)for(const ring of poly)for(const [x,y]of ring)expand(x,y);
  for(const m of activities.values())for(const poly of m)for(const ring of poly)for(const [x,y]of ring)expand(x,y);
  for(const a of [...p.walls,...p.annotations,...p.routes])for(const q of a.points)expand(q.x,q.y);
  const w=Math.max(800,maxX-minX),h=maxY-minY,margin=40,header=options.title?70:0;
  const modelName=(c:Camera)=>p.models?.find(m=>m.id===c.modelId)?.name||c.type;
  const groups=[...new Set(p.cameras.map(c=>`${modelName(c)}|${c.color}`))];
  const legendColumns=Math.max(1,Math.floor(w/190));
  const footer=options.legend&&!customLegend?Math.max(110,80+Math.ceil(groups.length/legendColumns)*25):45;
  let body='';
  if(options.background&&p.layers.background){
    if(p.plan.image)body+=`<image href="${p.plan.image}" width="${p.plan.width}" height="${p.plan.height}" opacity="${p.plan.opacity}"/>`;
    body+=`<g opacity="${p.plan.opacity}">`+shapes.map(s=>s.text?`<text x="${s.points[0].x}" y="${s.points[0].y}" text-anchor="middle" font-size="${s.fontSize||14}" fill="#7a8696">${escapeXml(s.text)}</text>`:`<path d="${s.points.map((q,i)=>`${i?'L':'M'}${q.x} ${q.y}`).join(' ')}${s.closed?' Z':''}" stroke="${s.layer==='家具'?'#cbd3de':'#8493a5'}" stroke-width="${s.layer==='家具'?1:2}" fill="${s.closed&&s.layer==='家具'?'#edf1f5':'none'}"/>`).join('')+'</g>';
  }
  if(p.scale){for(const c of p.cameras){
    if(p.layers.theoretical)body+=`<path d="${multiPath(theoretical(c,scale,p.mode,p.targetHeight))}" fill="none" stroke="${c.color}" stroke-width="1" stroke-dasharray="6 4"/>`;
    if(p.layers.reachable&&c.showActivity!==false)body+=`<path data-activity="${c.id}" d="${multiPath(activities.get(c.id)!)}" fill="none" stroke="${c.color}" stroke-dasharray="7 5" stroke-width="1.2"/>`;
    if(p.layers.coverage&&c.showCoverage!==false)body+=`<g id="coverage-${c.id}"><path d="${multiPath(regions.get(c.id)!)}" fill="${c.color}" fill-opacity="${c.opacity}" stroke="${c.color}" stroke-opacity=".65" stroke-width="1" fill-rule="evenodd"/></g>`;
  }}
  if(p.layers.walls)body+=p.walls.filter(w=>visible(p,{kind:'wall',id:w.id})).map(w=>`<path d="${wallPoints(w,scale).map((q,i)=>`${i?'L':'M'}${q.x} ${q.y}`).join(' ')}${w.kind==='polygon'?' Z':''}" fill="${w.kind==='polygon'?'#64748b':'none'}" fill-opacity=".18" stroke="${w.active?'#526277':'#a7b2c0'}" stroke-width="${Math.max(2,w.thickness/scale)}" stroke-linejoin="round"/>`).join('');
  for(const route of p.routes.filter(r=>visible(p,{kind:'route',id:r.id})))body+=`<polyline points="${route.points.map(q=>`${q.x},${q.y}`).join(' ')}" fill="none" stroke="#13a080" stroke-width="2" stroke-dasharray="6 3"/>`;
  for(const d of p.devices.filter(d=>visible(p,{kind:'device',id:d.id})))body+=`<g><rect opacity="${style.iconOpacity}" x="${d.x-iconSize}" y="${d.y-iconSize*.8}" width="${style.iconSize}" height="${style.iconSize*.8}" rx="3" fill="white" stroke="#13a080" stroke-width="2"/><text x="${d.x+iconSize+7}" y="${d.y+5}" font-size="${style.textSize}" opacity="${style.textOpacity}" fill="#158069">${escapeXml(d.name)}</text></g>`;
  for(const c of p.cameras){if(!visible(p,{kind:'camera',id:c.id}))continue;const q=labelOffset(p,c);body+='<g id="camera-'+c.id+'">'+(p.layers.cameras?'<g opacity="'+style.iconOpacity+'">'+cameraGlyph(c,iconSize)+'</g>':'')+(p.layers.labels?(style.leaders?'<line x1="'+c.x+'" y1="'+c.y+'" x2="'+(c.x+q.x)+'" y2="'+(c.y+q.y)+'" stroke="'+c.color+'" stroke-width=".75" opacity="'+style.textOpacity+'"/>':'')+'<text x="'+(c.x+q.x)+'" y="'+(c.y+q.y)+'" font-size="'+style.textSize+'" opacity="'+style.textOpacity+'" fill="'+c.color+'" font-weight="bold">'+escapeXml(cameraLabel(p,c))+'</text>':'')+'</g>';}
  if(customLegend){const l=legendBounds(p);body+='<g data-custom-legend="true" transform="translate('+l.x+' '+l.y+')"><rect width="'+l.w+'" height="'+l.h+'" rx="6" fill="white" fill-opacity=".94" stroke="#d9e2ee"/><text x="15" y="24" font-size="15" fill="#344b63">'+(en?'Equipment legend':'设备图例')+'</text>'+legendEntries(p).map((entry,i)=>{const x=22+(i%l.columns)*205,y=49+Math.floor(i/l.columns)*29;return cameraGlyph({...entry.camera,x,y},9)+'<text x="'+(x+19)+'" y="'+(y+5)+'" font-size="12" fill="#344b63">'+escapeXml(entry.name.length>18?entry.name.slice(0,17)+'…':entry.name)+' × '+entry.quantity+'</text>';}).join('')+'</g>';}
  if(p.layers.annotations)for(const a of p.annotations.filter(a=>visible(p,{kind:'annotation',id:a.id}))){const q=a.points[0];body+=a.kind==='measure'?`<path d="M${q.x} ${q.y} L${a.points[1].x} ${a.points[1].y}" stroke="#7c659b" stroke-width="1.5"/>`:'';body+=`<text x="${q.x}" y="${q.y-9}" font-size="14" fill="#526277">${escapeXml(a.text)}</text>`;}
  body+=compassSvg(p);
  const note=p.scale?(en?(p.mode==='installed'?'Installed geometry':'2D plan')+' · Horizontal range · Bearing referenced to north':(p.mode==='installed'?'安装几何':'二维平面')+' · '+p.scaleSource+' · 最大距离为水平距离 · 方位角以指北针为0°'):(en?'Not calibrated — positions and bearings only':'未标定，仅作点位与朝向示意');
  const modeNote=report.scaleMode==='scale'?(en?'PDF scale ':'PDF 比例 ')+ '1:'+report.denominator:(en?'PDF fitted to page':'PDF 适配纸张');
  let footerBody=`<text x="${margin}" y="${header+h+margin+30}" font-size="12" fill="#526277">${escapeXml(note+' · '+modeNote)}</text>`;
  if(options.legend&&!customLegend){footerBody+=groups.map((g,i)=>{const [type,color]=g.split('|');const x=margin+(i%legendColumns)*190,y=header+h+margin+62+Math.floor(i/legendColumns)*25;return `<circle cx="${x}" cy="${y}" r="5" fill="${color}"/><text x="${x+14}" y="${y+5}" font-size="13" fill="#344259">${escapeXml(type==='ptz'?'球机':type==='dome'?'半球':type==='bullet'?'枪机':type)} · ${p.cameras.filter(c=>modelName(c)===type&&c.color===color).length} ${en?'devices':'台'}</text>`;}).join('');}
  if(p.scale){const len=10/p.scale;footerBody+=`<g transform="translate(${w+margin-Math.min(len,w*.25)} ${header+h+margin+footer-15})"><path d="M0 -5V5M0 0H${Math.min(len,w*.25)}M${Math.min(len,w*.25)} -5V5" stroke="#526277"/><text x="0" y="20" font-size="12" fill="#526277">${(Math.min(len,w*.25)*p.scale).toFixed(1)} m</text></g>`;}
  return `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${w+margin*2}" height="${h+margin*2+header+footer}" viewBox="0 0 ${w+margin*2} ${h+margin*2+header+footer}"><rect width="100%" height="100%" fill="white"/><g font-family="SimHei, Microsoft YaHei, sans-serif">${options.title?`<text x="${margin}" y="40" font-size="${Math.min(24,Math.max(12,(w-(report.logo?180:0))/Math.max(1,[...p.name].reduce((sum,ch)=>sum+(/[\u0000-\u007f]/.test(ch)?.6:1),0))))}" fill="#183049">${escapeXml(p.name)}</text>${report.logo?'<image href="'+report.logo+'" x="'+(w+margin-150)+'" y="10" width="150" height="55" preserveAspectRatio="xMaxYMid meet"/>':''}<text x="${margin}" y="64" font-size="12" fill="#607089">${escapeXml(p.client)} · ${escapeXml(p.revision)} · ${new Date().toLocaleDateString(en?'en-GB':'zh-CN')}</text>`:''}<g transform="translate(${margin-minX} ${header+margin-minY})">${body}</g>${footerBody}</g></svg>`;
}
export function exportGuard(p:Project){for(const w of p.walls.filter(w=>w.active)){const error=wallError(w);if(error)throw new Error(error);}if(p.scale){for(const c of p.cameras){const error=cameraInvalid(c,p.walls,p.scale,p.mode,p.targetHeight);if(error)throw new Error(`${c.number}：${error}`);}}}
export function exportSvg(p:Project,opts:ExportOptions){exportGuard(p);download(buildSvg(p,opts),`${p.name}.svg`,'image/svg+xml;charset=utf-8');}
export async function exportPng(p:Project,opts:ExportOptions){
  exportGuard(p);const svg=buildSvg(p,opts),url=URL.createObjectURL(new Blob([svg],{type:'image/svg+xml'}));const img=new Image();
  try{await new Promise<void>((resolve,reject)=>{img.onload=()=>resolve();img.onerror=()=>reject(new Error('图像渲染失败'));img.src=url;});const cv=document.createElement('canvas');const factor=Math.min(2,6000/Math.max(img.width,img.height));cv.width=img.width*factor;cv.height=img.height*factor;cv.getContext('2d')!.drawImage(img,0,0,cv.width,cv.height);const blob=await new Promise<Blob>((resolve,reject)=>cv.toBlob(b=>b?resolve(b):reject(new Error('PNG 生成失败'))));download(blob,`${p.name}.png`,'image/png');}finally{URL.revokeObjectURL(url);}
}
let fontData:string|undefined;
async function font(){if(fontData)return fontData;const r=await fetch('/fonts/local-simhei.ttf');if(!r.ok)throw new Error('缺少本地中文字体，请先运行 npm run prepare:assets');const bytes=new Uint8Array(await r.arrayBuffer());let s='';for(let i=0;i<bytes.length;i+=32768)s+=String.fromCharCode(...bytes.subarray(i,i+32768));fontData=btoa(s);return fontData;}
export function pdfLayout(p:Project,width:number,height:number){const report=reportSettings(p),pageW=(report.paper==='a3'?420:297)-30,pageH=(report.paper==='a3'?297:210)-30;if(report.scaleMode==='scale'&&!p.scale)throw Error('固定比例输出需要先标定图纸');const ratio=report.scaleMode==='scale'?1000*p.scale!/report.denominator:Math.min(pageW/width,pageH/height);if(width*ratio>pageW+.01||height*ratio>pageH+.01)throw Error('当前图幅无法以 1:'+report.denominator+' 放入 '+report.paper.toUpperCase()+'；请增大比例分母或选择更大纸张。未自动缩小。');return {ratio,pageW,pageH,report};}
export async function exportPdf(p:Project,opts:ExportOptions){
  exportGuard(p);const [{jsPDF}]=await Promise.all([import('jspdf'),import('svg2pdf.js')]);const doc=new jsPDF({orientation:'landscape',unit:'mm',format:reportSettings(p).paper});
  doc.addFileToVFS('SimHei.ttf',await font());doc.addFont('SimHei.ttf','SimHei','normal');doc.addFont('SimHei.ttf','SimHei','bold');doc.setFont('SimHei');
  const root=new DOMParser().parseFromString(buildSvg(p,opts),'image/svg+xml').documentElement;
  const width=Number(root.getAttribute('width')),height=Number(root.getAttribute('height')),{ratio,pageW,pageH,report}=pdfLayout(p,width,height);
  await doc.svg(root as unknown as SVGElement,{x:15+(pageW-width*ratio)/2,y:15+(pageH-height*ratio)/2,width:width*ratio,height:height*ratio});
  for(const page of reportPages(p)){doc.addPage(report.paper,'landscape');const element=new DOMParser().parseFromString(page,'image/svg+xml').documentElement;const w=Number(element.getAttribute('width')),h=Number(element.getAttribute('height')),r=Math.min(pageW/w,pageH/h);await doc.svg(element as unknown as SVGElement,{x:15,y:15,width:w*r,height:h*r});}
  doc.save(`${p.name}.pdf`);
}
export function exportCsv(p:Project){const cell=(x:unknown)=>{let s=String(x??'');if(/^[=+@\-]/.test(s))s="'"+s;return '"'+s.replaceAll('"','""')+'"';};const rows=[['编号','名称','型号','类型','HFOV','VFOV','最大水平距离(m)','高度(m)','俯仰角','朝向','接入交换机','端口','IP'],...p.cameras.map(c=>[c.number,c.name,p.models?.find(m=>m.id===c.modelId)?.name||'',c.type,c.hfov,c.vfov,c.range,c.height,c.tilt,azimuth(p,c.direction),p.topology?.nodes.find(n=>n.id===c.network?.switchId)?.name||c.network?.switchId||'',c.network?.port||'',c.network?.ip||''])];download('\ufeff'+rows.map(r=>r.map(cell).join(',')).join('\r\n'),`${p.name}-点位清单.csv`,'text/csv;charset=utf-8');}
export const routeLength=(p:Project,points:{x:number;y:number}[],slack=0)=>points.slice(1).reduce((sum,q,i)=>sum+distance(q,points[i]),0)*(p.scale||0)*(1+slack/100);
