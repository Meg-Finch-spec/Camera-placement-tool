import type {Project} from './model';
import type {Item} from './editing';
import {cameraInvalid,wallError} from './geometry';
export type Issue={code:string;level:'error'|'warning';message:string;detail:string;item?:Item};
export function reviewProject(p:Project):Issue[]{
 const issues:Issue[]=[];const add=(code:string,level:Issue['level'],message:string,detail:string,item?:Item)=>issues.push({code,level,message,detail,item});
 if(!p.scale)add('scale','warning','图纸尚未标定比例','当前只能输出位置示意，不能据此判断米制覆盖距离。');
 p.walls.filter(w=>w.active).forEach(w=>{const error=wallError(w);if(error)add('wall','error',error,'请校核控制点、厚度或高度。',{kind:'wall',id:w.id});});
 p.cameras.forEach(c=>{const error=p.scale?cameraInvalid(c,p.walls,p.scale,p.mode,p.targetHeight):null;if(error)add('camera','error',`${c.number}：${error}`,'请调整位置或相机参数。',{kind:'camera',id:c.id});const model=p.models?.find(m=>m.id===c.modelId);if(!model)add('model','error',`${c.number} 的型号引用不存在`,'请选择有效型号。',{kind:'camera',id:c.id});if(model?.specNote&&!c.verifiedAt&&(!model.verifiedAt||c.overrides?.some(k=>['hfov','vfov','range','panRange','tiltRange'].includes(k)))&&/初值|未给出|待校核|请校核|非产品性能/.test(model.specNote))add('spec','warning',`${c.number} 的预设参数尚未校核`,model.specNote,{kind:'camera',id:c.id});});
 const nodes=[...p.cameras.map(c=>({id:c.id,name:c.number,...(c.network||{switchId:'',port:'',ip:''}),kind:'camera' as string})),...(p.topology?.nodes.filter(n=>!n.sourceId||!p.cameras.some(c=>c.id===n.sourceId)).map(n=>({...n}))||[])];
 const switches=new Map([...p.devices.filter(d=>d.type==='switch').map(d=>[d.id,d.name] as const),...(p.topology?.nodes.filter(n=>n.kind==='switch').map(n=>[n.id,n.name] as const)||[])]);
 const grouped=(key:(n:typeof nodes[number])=>string)=>{const map=new Map<string,typeof nodes>();for(const n of nodes){const k=key(n);if(k)map.set(k,[...(map.get(k)||[]),n]);}return [...map].filter(([,ns])=>ns.length>1);};
 for(const [ip,ns]of grouped(n=>n.ip?.trim().toLowerCase()||''))for(const n of ns)add('duplicate-ip','warning',`${n.name}：IP ${ip} 可能重复`,`同地址设备：${ns.map(x=>x.name).join('、')}。若使用隔离网段，请人工确认。`,p.cameras.some(c=>c.id===n.id)?{kind:'camera',id:n.id}:undefined);
 const portKey=(s:string)=>/^\d+$/.test(s.trim())?String(Number(s)):s.replace(/\s/g,'').toLowerCase();
 for(const [,ns]of grouped(n=>n.switchId&&n.port?`${n.switchId}/${portKey(n.port)}`:''))for(const n of ns)add('duplicate-port','warning',`${n.name}：接入端口重复`,`同一交换机端口被 ${ns.map(x=>x.name).join('、')} 使用，请核对现有接入关系。`,p.cameras.some(c=>c.id===n.id)?{kind:'camera',id:n.id}:undefined);
 for(const n of nodes.filter(n=>n.kind==='camera')){const item=p.cameras.some(c=>c.id===n.id)?{kind:'camera' as const,id:n.id}:undefined;if(n.switchId&&!switches.has(n.switchId))add('missing-switch','error',`${n.name} 引用的交换机不存在`,'重新选择已有交换机；工具不会自动调整网络结构。',item);if(!n.ip||!n.switchId||!n.port)add('network-incomplete','warning',n.name+' 的接入信息未核对','IP、交换机或端口尚未填写；不视为接入校核通过。',item);if(n.port&&!n.switchId)add('orphan-port','warning',`${n.name} 已填写端口但未指定交换机`,'请核对接入关系。',item);}
 const ids=new Set([...p.cameras,...p.devices].map(x=>x.id));for(const r of p.routes)if(!ids.has(r.from)||!ids.has(r.to))add('route','error','平面线路存在丢失的端点','请重新连接有效设备。',{kind:'route',id:r.id});for(const n of p.topology?.nodes||[])if(n.sourceId&&!ids.has(n.sourceId))add('stale-topology','warning',`拓扑节点 ${n.name} 的原点位已删除`,'在拓扑中重新生成，以更新既有图形。');const topoIds=new Set(p.topology?.nodes.map(n=>n.id)||[]);for(const l of p.topology?.links||[])if(!topoIds.has(l.from)||!topoIds.has(l.to))add('topology-link','error','拓扑链路引用了不存在的节点','请校核该链路的两端。');return issues;
}
