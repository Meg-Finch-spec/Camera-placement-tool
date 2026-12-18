import type {Camera,Point,Project} from './model';
import {modelVisible} from './models';
import type {Item} from './editing';
export type ObjectKind=Item['kind'];
export type LayerKind='cameras'|'walls'|'devices'|'routes'|'annotations'|'background';
export type EditSettings={grid:boolean;endpoints:boolean;guides:boolean;gridSize:number};
export type LockSettings={objects:string[];layers:LayerKind[];models:string[]};
export type ReportSettings={paper:'a3'|'a4';language:'zh'|'en';logo?:string;scaleMode:'fit'|'scale';denominator:number};
export const settings=(p:Project):EditSettings=>({grid:false,endpoints:true,guides:true,gridSize:20,...p.editing});
export const locks=(p:Project):LockSettings=>({objects:[],layers:[],models:[],...p.locks});
export const reportSettings=(p:Project):ReportSettings=>({paper:'a3',language:'zh',scaleMode:'fit',denominator:100,...p.report});
export const collection={camera:'cameras',wall:'walls',device:'devices',route:'routes',annotation:'annotations'} as const;
export function entity(p:Project,item:Item):any{return p[collection[item.kind]].find(x=>x.id===item.id);}
export function visible(p:Project,item:Item){const v=entity(p,item);if(!v)return false;if(p.hiddenKinds?.includes(item.kind))return false;if(item.kind==='camera')return modelVisible(p,v)&&(p.layers.cameras||p.layers.labels);if(item.kind==='wall')return p.layers.walls;if(item.kind==='annotation')return p.layers.annotations;return true;}
export function locked(p:Project,item:Item){const l=locks(p);return l.objects.includes(item.id)||l.layers.includes(collection[item.kind])||(item.kind==='camera'&&l.models.includes(entity(p,item)?.modelId));}
export function editable(p:Project,item:Item){return visible(p,item)&&!locked(p,item);}
export function visibleItems(p:Project,onlyEditable=false):Item[]{return (Object.keys(collection) as ObjectKind[]).flatMap(kind=>p[collection[kind]].map(x=>({kind,id:x.id}))).filter(x=>visible(p,x)&&(!onlyEditable||!locked(p,x)));}
export function toggleLocks(p:Project,items:Item[],value?:boolean){const l=p.locks=locks(p);const lock=value??!items.every(i=>l.objects.includes(i.id));const ids=new Set(l.objects);items.forEach(i=>lock?ids.add(i.id):ids.delete(i.id));l.objects=[...ids];}
export function anchors(p:Project,exclude:string[]=[]):Point[]{return visibleItems(p).filter(i=>!exclude.includes(i.id)).flatMap(i=>{const v=entity(p,i);return v.points||[{x:v.x,y:v.y}];});}
export function snapPoint(p:Project,q:Point,tolerance:number,exclude:string[]=[]){const s=settings(p),points=anchors(p,exclude);if(s.endpoints){const near=points.map(a=>({a,d:Math.hypot(a.x-q.x,a.y-q.y)})).filter(x=>x.d<=tolerance).sort((a,b)=>a.d-b.d)[0];if(near)return {point:{...near.a},x:near.a.x,y:near.a.y,label:'端点吸附'};}
 let point={...q},x:number|undefined,y:number|undefined;
 if(s.guides){const xs=points.filter(a=>Math.abs(a.x-q.x)<=tolerance).sort((a,b)=>Math.abs(a.x-q.x)-Math.abs(b.x-q.x));const ys=points.filter(a=>Math.abs(a.y-q.y)<=tolerance).sort((a,b)=>Math.abs(a.y-q.y)-Math.abs(b.y-q.y));if(xs[0])point.x=x=xs[0].x;if(ys[0])point.y=y=ys[0].y;}
 if(s.grid&&s.gridSize>0){if(x===undefined)point.x=Math.round(point.x/s.gridSize)*s.gridSize;if(y===undefined)point.y=Math.round(point.y/s.gridSize)*s.gridSize;}
 return {point,x,y,label:x!==undefined||y!==undefined?'对齐吸附':s.grid?'网格吸附':''};
}
export const overrideKeys=['hfov','vfov','range','panRange','tiltRange','opacity','showCoverage','showActivity'] as const;
export function markOverrides(c:Camera,before:Camera){for(const key of overrideKeys)if(c[key]!==before[key])c.overrides=[...new Set([...(c.overrides||[]),key])];}
export function invalidateVerification(before:Project,next:Project){for(const c of next.cameras){const old=before.cameras.find(x=>x.id===c.id);if(old&&c.verifiedAt===old.verifiedAt&&['hfov','vfov','range','height','tilt','focal','sensorWidth','sensorHeight'].some(k=>(c as any)[k]!== (old as any)[k]))delete c.verifiedAt;}for(const m of next.models||[]){const old=before.models?.find(x=>x.id===m.id);if(old&&m.verifiedAt===old.verifiedAt&&overrideKeys.some(k=>m[k]!==old[k]))delete m.verifiedAt;}}
export function resetOverrides(p:Project,id:string){const c=p.cameras.find(x=>x.id===id),m=p.models?.find(x=>x.id===c?.modelId);if(!c||!m)return;for(const key of overrideKeys)(c as any)[key]=m[key];c.lensMode='manual';c.overrides=[];delete c.verifiedAt;}
export function cameraLabel(p:Project,c:Camera){const mode=p.display?.labelMode||'number';return mode==='name'?c.name:mode==='both'&&c.name!==c.number?`${c.number} · ${c.name}`:c.number;}
export const labelOffset=(p:Project,c:Camera,unit=1)=>c.label||{x:((p.display?.iconSize||26)/2+9)*unit,y:-8*unit};
export type LegendEntry={camera:Camera;name:string;color:string;quantity:number};
export function legendEntries(p:Project):LegendEntry[]{const map=new Map<string,LegendEntry>();for(const c of p.cameras.filter(c=>modelVisible(p,c))){const key=c.modelId||`${c.type}|${c.color}`;const row=map.get(key);if(row)row.quantity++;else map.set(key,{camera:c,name:p.models?.find(m=>m.id===c.modelId)?.name||c.name,color:c.color,quantity:1});}return [...map.values()];}
export function legendBounds(p:Project){const l=p.legend||{enabled:false,x:20,y:p.plan.height-120,columns:1};const cols=Math.max(1,l.columns),rows=Math.ceil(legendEntries(p).length/cols);return {...l,w:cols*205+24,h:rows*29+45};}

export function trackInstanceEdits(before:Project,next:Project){for(const c of next.cameras){const old=before.cameras.find(x=>x.id===c.id);if(!old||old.modelId!==c.modelId)continue;const m=next.models?.find(m=>m.id===c.modelId),oldM=before.models?.find(m=>m.id===c.modelId);const explicitReset=!!old.overrides?.length&&c.overrides?.length===0;if(explicitReset)continue;for(const key of overrideKeys)if(c[key]!==old[key]&&m?.[key]===oldM?.[key])c.overrides=[...new Set([...(c.overrides||[]),key])];}}
