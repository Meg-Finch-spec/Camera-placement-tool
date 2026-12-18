import {get,set} from 'idb-keyval';
import {strToU8,strFromU8,zipSync,unzipSync} from 'fflate';
import {upgradeProject} from './model';
import type {Project} from './model';
import {saveToVault,loadFromVault} from './projectVault';
export const saveLocal=(p:Project)=>saveToVault(p);
export const loadLocal=async()=>await loadFromVault()||await get<Project>('camera-moni-project');
export function download(data:BlobPart,name:string,type='application/octet-stream'){
  const url=URL.createObjectURL(new Blob([data],{type}));const a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),5000);
}
export function projectArchive(p:Project):Uint8Array {return zipSync({'project.json':strToU8(JSON.stringify(p))},{level:6});}
export function validateProject(p:any):asserts p is Project {
  if(!p||p.schemaVersion!==1||typeof p.name!=='string'||!Array.isArray(p.cameras)||!Array.isArray(p.walls)||!p.plan||!Array.isArray(p.plan.shapes)||!p.layers)throw new Error('不兼容或损坏的工程文件');
  if(!['id','name','client','revision','scaleSource'].every(k=>typeof p[k]==='string')||typeof p.plan.name!=='string'||!Array.isArray(p.plan.hiddenLayers)||!p.plan.hiddenLayers.every((l:any)=>typeof l==='string')||!Array.isArray(p.plan.candidates)||!Array.isArray(p.plan.warnings))throw new Error('工程基本信息损坏');
  if(!['background','coverage','theoretical','reachable','walls','cameras','labels','annotations'].every(k=>typeof p.layers[k]==='boolean'))throw new Error('图层配置无效');
  const finite=(v:any)=>typeof v==='number'&&Number.isFinite(v);
  const point=(q:any)=>q&&finite(q.x)&&finite(q.y)&&Math.abs(q.x)<1e9&&Math.abs(q.y)<1e9;
  if(!finite(p.plan.width)||!finite(p.plan.height)||p.plan.width<=0||p.plan.height<=0||p.plan.width>1e6||p.plan.height>1e6)throw new Error('工程尺寸无效');
  if(p.scale!==null&&(!finite(p.scale)||p.scale<=0))throw new Error('工程比例无效');
  if(!['planar','installed'].includes(p.mode)||!finite(p.targetHeight))throw new Error('计算模式无效');
  if(p.cameras.length>500||p.walls.length>10000||p.plan.shapes.length>100000)throw new Error('工程对象数量超限');
  if(p.plan.image&&!/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(p.plan.image))throw new Error('工程图片类型不安全');
  if(p.compass&&(!point(p.compass)||!finite(p.compass.angle)||!finite(p.compass.size)||p.compass.size<20||p.compass.size>180||typeof p.compass.visible!=='boolean'))throw new Error('指北针配置无效');
  if(p.display&&(!['iconSize','textSize','iconOpacity','textOpacity'].every(k=>finite(p.display[k]))||p.display.iconSize<12||p.display.iconSize>100||p.display.textSize<8||p.display.textSize>48||p.display.iconOpacity<0||p.display.iconOpacity>1||p.display.textOpacity<0||p.display.textOpacity>1))throw new Error('设备显示配置无效');
  const strings=(v:any)=>Array.isArray(v)&&v.length<=15000&&v.every((s:any)=>typeof s==='string');
  if(p.editing&&(!['grid','endpoints','guides'].every(k=>typeof p.editing[k]==='boolean')||!finite(p.editing.gridSize)||p.editing.gridSize<=0||p.editing.gridSize>1e9))throw Error('吸附配置无效');
  if(p.locks&&(!strings(p.locks.objects)||!strings(p.locks.models)||!strings(p.locks.layers)||p.locks.layers.some((s:string)=>!['cameras','walls','devices','routes','annotations','background'].includes(s))))throw Error('锁定配置无效');
  if(p.hiddenKinds&&(!strings(p.hiddenKinds)||p.hiddenKinds.some((s:string)=>!['camera','wall','device','route','annotation'].includes(s))))throw Error('隐藏对象配置无效');
  if(p.legend&&(!point(p.legend)||typeof p.legend.enabled!=='boolean'||!Number.isInteger(p.legend.columns)||p.legend.columns<1||p.legend.columns>4))throw Error('图例配置无效');
  if(p.report&&(!['a3','a4'].includes(p.report.paper)||!['zh','en'].includes(p.report.language)||!['fit','scale'].includes(p.report.scaleMode)||!finite(p.report.denominator)||p.report.denominator<1||p.report.denominator>100000||p.report.logo&&!/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(p.report.logo)))throw Error('客户出图配置无效');
  if(p.display?.labelMode&&!['number','name','both'].includes(p.display.labelMode)||p.display?.leaders!==undefined&&typeof p.display.leaders!=='boolean')throw Error('标签配置无效');
  for(const c of p.cameras)if(c.mountBearing!==undefined&&(!finite(c.mountBearing)||c.mountBearing<0||c.mountBearing>=360)||c.label&&!point(c.label)||c.overrides&&(!strings(c.overrides)||c.overrides.some((s:string)=>!['hfov','vfov','range','panRange','tiltRange','opacity','showCoverage','showActivity'].includes(s)))||c.verifiedAt!==undefined&&typeof c.verifiedAt!=='string')throw Error('单机参数配置无效');
  const ids=new Set<string>(),numbers=new Set<string>();
  if(p.topology){for(const r of p.topology.regions||[])if(r.bounds&&(!point(r.bounds)||!finite(r.bounds.w)||!finite(r.bounds.h)||r.bounds.w<260||r.bounds.h<160))throw new Error('区域尺寸无效');for(const l of p.topology.links||[])if((l.color!==undefined&&!/^#[0-9a-fA-F]{6}$/.test(l.color))||(l.routing!==undefined&&!['straight','orthogonal'].includes(l.routing))||(l.bridge!==undefined&&typeof l.bridge!=='boolean'))throw new Error('线路样式无效');}
  if(p.reportColumns!==undefined&&(!Array.isArray(p.reportColumns)||p.reportColumns.some((k:any)=>!['image','hfov','vfov','range','direction','height','tilt'].includes(k))))throw new Error('清单字段配置无效');
  if(p.models)for(const m of p.models){if(m.productImage&&!/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(m.productImage))throw new Error('产品图片无效');if(m.deviceName!==undefined&&typeof m.deviceName!=='string')throw new Error('设备名称无效');}
  if(p.topology){const t=p.topology;if(!Array.isArray(t.nodes)||!Array.isArray(t.links)||!Array.isArray(t.regions)||!Array.isArray(t.excluded)||!Array.isArray(t.labelFields)||t.nodes.length>2000||t.links.length>10000)throw new Error('拓扑结构无效');const tids=new Set();for(const n of t.nodes){if(!point(n)||typeof n.id!=='string'||tids.has(n.id)||!['camera','switch','nvr','platform','subnet'].includes(n.kind)||!['existing','new'].includes(n.origin)||!['name','ip','model','port','switchId','region'].every(k=>typeof n[k]==='string'))throw new Error('拓扑节点无效');tids.add(n.id);}for(const l of t.links)if(!tids.has(l.from)||!tids.has(l.to)||!['copper','fiber'].includes(l.medium)||typeof l.bandwidth!=='string'||typeof l.port!=='string')throw new Error('拓扑链路无效');for(const r of t.regions)if(typeof r.id!=='string'||typeof r.name!=='string'||typeof r.collapsed!=='boolean')throw new Error('拓扑区域无效');if(!t.labelFields.every((k:any)=>['ip','model','port'].includes(k))||!/^#[0-9a-fA-F]{6}$/.test(t.newColor)||!/^#[0-9a-fA-F]{6}$/.test(t.existingColor))throw new Error('拓扑样式无效');}
  if(p.models!==undefined){if(!Array.isArray(p.models)||p.models.length>500)throw new Error('型号库无效');const mids=new Set();for(const m of p.models){if(!m||typeof m.id!=='string'||mids.has(m.id)||typeof m.name!=='string'||!['bullet','ptz','dome','platform'].includes(m.type)||!/^#[0-9a-fA-F]{6}$/.test(m.color)||!['hfov','vfov','range','panRange','tiltRange','opacity'].every(k=>finite(m[k]))||m.hfov<=0||m.hfov>=180||m.vfov<=0||m.vfov>=180||m.range<=0||m.panRange<0||m.panRange>360||m.tiltRange<0||m.tiltRange>180||!['visible','showCoverage','showActivity'].every(k=>typeof m[k]==='boolean'))throw new Error('型号参数无效');mids.add(m.id);}for(const c of p.cameras)if(!mids.has(c.modelId)||!Number.isInteger(c.sequence)||c.sequence<1||['showCoverage','showActivity'].some(k=>typeof c[k]!=='boolean')||!finite(c.tiltRange)||c.tiltRange<0||c.tiltRange>180)throw new Error('摄像头型号或显示配置无效');}
  for(const c of p.cameras){if(!point(c)||!['direction','hfov','vfov','range','height','tilt','opacity','focal','sensorWidth','sensorHeight','panRange'].every(k=>finite(c[k]))||c.hfov<=0||c.hfov>=180||c.vfov<=0||c.vfov>=180||c.range<=0||!/^#[0-9a-fA-F]{6}$/.test(c.color)||!['bullet','ptz','dome','platform'].includes(c.type)||!Array.isArray(c.presets)||c.presets.some((x:any)=>!finite(x.direction)||!finite(x.tilt)||typeof x.name!=='string')||typeof c.number!=='string'||ids.has(c.id)||numbers.has(c.number))throw new Error('摄像头参数无效或编号重复');ids.add(c.id);numbers.add(c.number);}
  for(const w of p.walls){if(!['line','polyline','curve','polygon'].includes(w.kind)||!Array.isArray(w.points)||w.points.length>10000||!w.points.every(point)||!finite(w.thickness)||w.thickness<0||!finite(w.base)||(w.top!==null&&(!finite(w.top)||w.top<=w.base)))throw new Error('障碍物参数无效');}
  for(const s of p.plan.shapes)if(!Array.isArray(s.points)||!s.points.every(point)||s.points.length>100000||typeof s.layer!=='string'||(s.text!==undefined&&typeof s.text!=='string'))throw new Error('CAD 几何无效');
  for(const key of ['annotations','devices','routes'])if(!Array.isArray(p[key]))throw new Error('工程数据缺失');
  for(const a of p.annotations)if(!Array.isArray(a.points)||!a.points.every(point)||typeof a.text!=='string')throw new Error('标注数据无效');
  for(const d of p.devices)if(!point(d)||!['switch','nvr'].includes(d.type)||!finite(d.ports))throw new Error('设备数据无效');
  for(const r of p.routes)if(!Array.isArray(r.points)||!r.points.every(point)||!finite(r.slack))throw new Error('线路数据无效');
}
export function readArchive(bytes:Uint8Array):Project{
  if(bytes.byteLength>60e6)throw new Error('工程包超过 60 MB');let total=0;
  const files=unzipSync(bytes,{filter:file=>{total+=file.originalSize;if(total>100e6)throw new Error('工程解压后超过 100 MB');return file.name==='project.json';}});
  if(!files['project.json'])throw new Error('工程包缺少 project.json');const p=JSON.parse(strFromU8(files['project.json']));validateProject(p);upgradeProject(p);return p;
}
