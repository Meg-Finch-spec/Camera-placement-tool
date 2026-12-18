import type {Topology,TopoLink,TopoRegion} from './topology';
import {regionBounds} from './topology';
export type XY={x:number;y:number};
export type Box={x:number;y:number;w:number;h:number};
export function selectInBox(t:Topology,b:Box,region=''){return t.nodes.filter(n=>(!region||n.region===region)&&!t.regions.find(r=>r.id===n.region)?.collapsed&&n.x>=b.x&&n.y>=b.y&&n.x+205<=b.x+b.w&&n.y+108<=b.y+b.h).map(n=>n.id);}
export function moveRegion(t:Topology,id:string,dx:number,dy:number){const r=t.regions.find(r=>r.id===id);if(!r)return;const b=regionBounds(t,r);r.bounds={...b,x:b.x+dx,y:b.y+dy};for(const n of t.nodes.filter(n=>n.region===id)){n.x+=dx;n.y+=dy;}}
export function resizeRegion(t:Topology,id:string,b:Box){const r=t.regions.find(r=>r.id===id);if(r)r.bounds={x:Math.max(0,b.x),y:Math.max(0,b.y),w:Math.max(260,b.w),h:Math.max(160,b.h)};}
export function regionFit(t:Topology,id:string){const r=t.regions.find(r=>r.id===id);if(r)delete r.bounds;}
export function lineColor(t:Topology,l:TopoLink){return l.color||(l.medium==='fiber'?t.newColor:'#7e8fa3');}
function nodeBox(t:Topology,id:string){const n=t.nodes.find(n=>n.id===id);if(!n)return null;const r=t.regions.find(r=>r.id===n.region&&r.collapsed);return r?{...regionBounds(t,r),h:45,group:r.id}:{x:n.x,y:n.y,w:205,h:108,group:''};}
export function linePoints(t:Topology,l:TopoLink):XY[]{const a=nodeBox(t,l.from),b=nodeBox(t,l.to);if(!a||!b||(a.group&&a.group===b.group))return [];const ac={x:a.x+a.w/2,y:a.y+a.h/2},bc={x:b.x+b.w/2,y:b.y+b.h/2};const dx=bc.x-ac.x,dy=bc.y-ac.y;if(Math.hypot(dx,dy)<1e-9)return [];
 if(l.routing==='orthogonal'){
  if(Math.abs(dy)>=Math.abs(dx)){const start={x:ac.x,y:ac.y+Math.sign(dy)*a.h/2},end={x:bc.x,y:bc.y-Math.sign(dy)*b.h/2},y=(start.y+end.y)/2;return [start,{x:start.x,y},{x:end.x,y},end];}
  const start={x:ac.x+Math.sign(dx)*a.w/2,y:ac.y},end={x:bc.x-Math.sign(dx)*b.w/2,y:bc.y},x=(start.x+end.x)/2;return[start,{x,y:start.y},{x,y:end.y},end];
 }
 const factor=(box:Box)=>Math.min(Math.abs(dx)<1e-9?Infinity:box.w/2/Math.abs(dx),Math.abs(dy)<1e-9?Infinity:box.h/2/Math.abs(dy));const fa=factor(a),fb=factor(b);return[{x:ac.x+dx*fa,y:ac.y+dy*fa},{x:bc.x-dx*fb,y:bc.y-dy*fb}];
}
export function segmentCross(a:XY,b:XY,c:XY,d:XY):{x:number;y:number;t:number}|null{const rx=b.x-a.x,ry=b.y-a.y,sx=d.x-c.x,sy=d.y-c.y,den=rx*sy-ry*sx;if(Math.abs(den)<1e-9)return null;const t=((c.x-a.x)*sy-(c.y-a.y)*sx)/den,u=((c.x-a.x)*ry-(c.y-a.y)*rx)/den;return t>1e-6&&t<1-1e-6&&u>1e-6&&u<1-1e-6?{x:a.x+rx*t,y:a.y+ry*t,t}:null;}
export function plainPath(points:XY[]){return points.map((p,i)=>`${i?'L':'M'}${p.x} ${p.y}`).join(' ');}
export function topologyLines(t:Topology,region=''){
 const links=t.links.filter(l=>{const a=t.nodes.find(n=>n.id===l.from),b=t.nodes.find(n=>n.id===l.to);return a&&b&&(!region||(a.region===region&&b.region===region));});const all=links.map(l=>linePoints(t,l));
 return links.map((link,index)=>{const pts=all[index];if(pts.length<2)return {link,path:'',plain:'',points:pts,label:{x:0,y:0},crossings:0};let path=`M${pts[0].x} ${pts[0].y}`,crossings=0;
  for(let i=1;i<pts.length;i++){const a=pts[i-1],b=pts[i],len=Math.hypot(b.x-a.x,b.y-a.y);if(len<1e-6)continue;const ux=(b.x-a.x)/len,uy=(b.y-a.y)/len;const ts:number[]=[];
   if(link.bridge!==false)for(let j=0;j<index;j++){const other=links[j];if([other.from,other.to].some(id=>id===link.from||id===link.to))continue;for(let k=1;k<all[j].length;k++){const cross=segmentCross(a,b,all[j][k-1],all[j][k]);if(cross&&cross.t*len>10&&(1-cross.t)*len>10)ts.push(cross.t);}}
   let last=-Infinity;for(const value of [...new Set(ts.map(x=>Math.round(x*1e6)/1e6))].sort((a,b)=>a-b)){if((value-last)*len<18)continue;last=value;const x=a.x+(b.x-a.x)*value,y=a.y+(b.y-a.y)*value,r=7;path+=` L${x-ux*r} ${y-uy*r} C${x-ux*r-uy*r*1.3} ${y-uy*r+ux*r*1.3} ${x+ux*r-uy*r*1.3} ${y+uy*r+ux*r*1.3} ${x+ux*r} ${y+uy*r}`;crossings++;}path+=` L${b.x} ${b.y}`;
  }let best=1;for(let i=2;i<pts.length;i++)if(Math.hypot(pts[i].x-pts[i-1].x,pts[i].y-pts[i-1].y)>Math.hypot(pts[best].x-pts[best-1].x,pts[best].y-pts[best-1].y))best=i;const mid=pts[best-1],next=pts[best];return{link,path,plain:plainPath(pts),points:pts,label:{x:mid.x+(next.x-mid.x)*.35,y:mid.y+(next.y-mid.y)*.35-10},crossings};
 });
}
