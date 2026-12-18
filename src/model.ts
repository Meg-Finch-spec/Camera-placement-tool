import {upgradeProject} from './models';
export {upgradeProject,fromModel,modelVisible} from './models';
export type Point = { x: number; y: number };
export type Camera = Point & { mountBearing?:number; label?:Point; overrides?:string[]; verifiedAt?:string; id: string; number: string; name: string; network?:{switchId:string;port:string;ip:string;region:string}; type: 'bullet' | 'ptz' | 'dome' | 'platform'; modelId?:string; sequence?:number; showCoverage?:boolean; showActivity?:boolean; tiltRange?:number; direction: number; hfov: number; vfov: number; range: number; height: number; tilt: number; color: string; opacity: number; lensMode: 'manual' | 'sensor'; focal: number; sensorWidth: number; sensorHeight: number; panRange: number; presets: { name: string; direction: number; tilt: number }[] };
export type Wall = { id: string; name: string; kind: 'line' | 'polyline' | 'curve' | 'polygon'; points: Point[]; active: boolean; thickness: number; base: number; top: number | null };
export type CadShape = { id: string; layer: string; points: Point[]; closed?: boolean; text?: string; fontSize?: number };
export type ScaleCandidate = { value: number; source: string; detail: string };
export type Plan = { name: string; width: number; height: number; image?: string; shapes: CadShape[]; hiddenLayers: string[]; opacity: number; candidates: ScaleCandidate[]; warnings: string[] };
export type Layers = { background: boolean; cameras: boolean; labels: boolean; walls: boolean; coverage: boolean; theoretical: boolean; reachable: boolean; annotations: boolean };
export type Annotation = { id: string; points: Point[]; text: string; kind: 'text' | 'measure' };
export type Device = Point & { id: string; name: string; type: 'switch' | 'nvr'; ports: number };
export type Route = { id: string; from: string; to: string; points: Point[]; cable: string; slack: number };
export type CameraModel={verifiedAt?:string;source?:string;specNote?:string;productImage?:string;deviceName?:string;id:string;name:string;type:Camera["type"];color:string;hfov:number;vfov:number;range:number;panRange:number;tiltRange:number;opacity:number;visible:boolean;showCoverage:boolean;showActivity:boolean};
export type Project = { editing?:import('./workflow').EditSettings; locks?:import('./workflow').LockSettings; hiddenKinds?:string[]; report?:import('./workflow').ReportSettings; legend?:{enabled:boolean;x:number;y:number;columns:number}; compass?:{angle:number;x:number;y:number;size:number;visible:boolean}; display?:{iconSize:number;textSize:number;iconOpacity:number;textOpacity:number;labelMode?:'number'|'name'|'both';leaders?:boolean}; topology?:import("./topology").Topology;reportColumns?:string[]; models?:CameraModel[]; schemaVersion: 1; id: string; name: string; client: string; revision: string; mode: 'planar' | 'installed'; targetHeight: number; scale: number | null; scaleSource: string; calibration?: { points: Point[]; length: number }; plan: Plan; cameras: Camera[]; walls: Wall[]; annotations: Annotation[]; layers: Layers; devices: Device[]; routes: Route[]; updatedAt: string };
export const uid = () => crypto.randomUUID();
export function makeCamera(p: Point, cameras: Camera[], type: Camera['type'] = 'bullet'): Camera {
  let n = 1; while (cameras.some(c => c.number === `C${String(n).padStart(2, '0')}`)) n++;
  return { ...p, id: uid(), number: `C${String(n).padStart(2, '0')}`, name: type === 'ptz' ? '球机' : type === 'dome' ? '半球摄像头' : '枪式摄像头', type, direction: 120, hfov: 80, vfov: 50, range: 18, height: 3, tilt: 30, color: '#367cf6', opacity: .18, lensMode: 'manual', focal: 2.8, sensorWidth: 5.6, sensorHeight: 3.15, panRange: 360, tiltRange:90, showCoverage:true, showActivity:true, presets: [] };
}
export function emptyProject(): Project {
  return { schemaVersion: 1, id: uid(), name: '未命名布置方案', client: '', revision: 'V1.0', mode: 'planar', targetHeight: 0, scale: null, scaleSource: '未标定', plan: { name: '空白图纸', width: 1200, height: 800, shapes: [], hiddenLayers: [], opacity: .65, candidates: [], warnings: [] }, cameras: [], walls: [], annotations: [], layers: { background: true, cameras: true, labels: true, walls: true, coverage: true, theoretical: false, reachable: true, annotations: true }, devices: [], routes: [], updatedAt: new Date().toISOString() };
}
export function demoProject(): Project {
  const p = emptyProject(); p.name = '云栖园区 · 一层安防布置'; p.client = '园区管理中心'; p.scale = .05; p.scaleSource = '示例图纸 · 20 px = 1 m'; p.plan.name = '一层建筑平面图';
  p.plan.shapes = [
    { id:'outer', layer:'建筑', points:[{x:90,y:90},{x:1110,y:90},{x:1110,y:710},{x:90,y:710}],closed:true },
    { id:'room1', layer:'建筑', points:[{x:90,y:400},{x:380,y:400},{x:380,y:90}] },
    { id:'room2', layer:'建筑', points:[{x:380,y:400},{x:580,y:400}] },
    { id:'room3', layer:'建筑', points:[{x:660,y:400},{x:850,y:400},{x:850,y:90}] },
    { id:'room4', layer:'建筑', points:[{x:850,y:400},{x:1110,y:400}] },
    ...['接待大厅','办公区 A','办公区 B','设备机房','中央通道','会议室'].map((text,i)=>({id:`text${i}`,layer:'文字',text,fontSize:18,points:[[{x:220,y:270},{x:600,y:325},{x:980,y:270},{x:235,y:570},{x:615,y:580},{x:980,y:570}][i]]})),
    ...[470,590,710].map((x,i)=>({id:`desk${i}`,layer:'家具',points:[{x,y:170},{x:x+65,y:170},{x:x+65,y:260},{x,y:260}],closed:true})),
  ];
  p.walls = p.plan.shapes.filter(s=>s.layer==='建筑').map(s=>({id:uid(),name:'建筑墙体',kind:s.closed?'polygon':'polyline',points:s.points,active:true,thickness:.12,base:0,top:null}));
  // The perimeter is an open chain, not a filled obstacle encompassing the building.
  p.walls[0].kind='polyline'; p.walls[0].points=[...p.walls[0].points,p.walls[0].points[0]];
  for(const [i,pos] of [{x:125,y:125},{x:1080,y:125},{x:415,y:680},{x:1080,y:680}].entries()) {
    const c=makeCamera(pos,p.cameras,i===3?'ptz':'bullet'); c.direction=[130,225,40,310][i]; c.color=['#367cf6','#367cf6','#12a683','#8b5cf6'][i]; c.name=['接待大厅入口','办公区通道','设备机房外围','会议室全景'][i]; c.range=[21,21,23,20][i]; p.cameras.push(c);
  }
  upgradeProject(p);return p;
}
