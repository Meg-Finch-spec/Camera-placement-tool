import polygonClipping, { type MultiPolygon, type Polygon, type Pair } from 'polygon-clipping';
import type { Point, Wall, Camera, Project } from './model';
export const rad = (a:number)=>a*Math.PI/180;
export const distance=(a:Point,b:Point)=>Math.hypot(a.x-b.x,a.y-b.y);
export const angle=(a:Point,b:Point)=>(Math.atan2(b.x-a.x,a.y-b.y)*180/Math.PI+360)%360;
export function curvePoints(points:Point[],tol:number):Point[] {
  if(points.length!==3&&points.length!==4)return points;
  const out:Point[]=[points[0]];
  function split(ps:Point[],depth:number) {
    const a=ps[0],b=ps.at(-1)!; const len=distance(a,b);
    const flat=Math.max(...ps.slice(1,-1).map(p=>{if(!len)return distance(p,a);const t=Math.max(0,Math.min(1,((p.x-a.x)*(b.x-a.x)+(p.y-a.y)*(b.y-a.y))/(len*len)));return distance(p,{x:a.x+t*(b.x-a.x),y:a.y+t*(b.y-a.y)});}));
    if(flat<=tol||depth>=18){out.push(b);return;}
    const levels=[ps]; while(levels.at(-1)!.length>1){const l=levels.at(-1)!;levels.push(l.slice(1).map((p,i)=>({x:(p.x+l[i].x)/2,y:(p.y+l[i].y)/2})));}
    split(levels.map(l=>l[0]),depth+1);split(levels.map(l=>l.at(-1)!).reverse(),depth+1);
  } split(points,0);return out;
}
export function wallPoints(w:Wall,scale:number){return w.kind==='curve'?curvePoints(w.points,.005/scale):w.points;}
export function wallSegments(w:Wall,scale:number):[Point,Point][] {
  const pts=wallPoints(w,scale); const segs:[Point,Point][]=pts.slice(1).map((p,i)=>[pts[i],p]);
  if(w.kind==='polygon'&&pts.length>2)segs.push([pts.at(-1)!,pts[0]]);return segs;
}
export function wallError(w:Wall):string|null {
  if(w.points.some(p=>!Number.isFinite(p.x)||!Number.isFinite(p.y)))return `${w.name} 包含无效坐标`;
  if(w.top!==null&&w.top<=w.base)return `${w.name} 的顶部须高于底部`;
  if(w.kind==='polygon'){
    if(w.points.length<3)return `${w.name} 至少需要三个顶点`;
    const pts=w.points;const cross=(a:Point,b:Point,c:Point)=>(b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x);
    for(let i=0;i<pts.length;i++)for(let j=i+2;j<pts.length;j++){
      if(i===0&&j===pts.length-1)continue;const a=pts[i],b=pts[(i+1)%pts.length],c=pts[j],d=pts[(j+1)%pts.length];
      if(cross(a,b,c)*cross(a,b,d)<0&&cross(c,d,a)*cross(c,d,b)<0)return `${w.name} 轮廓自交，请调整控制点`;
    }
  }return null;
}
function close(r:Pair[]):Polygon{return [[...r,r[0]]];}
function clip(r:Pair[], fn:(p:Pair)=>number):Pair[]{
  const out:Pair[]=[];
  for(let i=0;i<r.length;i++){const a=r[i],b=r[(i+1)%r.length],da=fn(a),db=fn(b);if(da>=-1e-10)out.push(a);if((da>=0)!==(db>=0)){const t=da/(da-db);out.push([a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t]);}}
  return out;
}
export function theoretical(c:Camera,scale:number,mode:Project['mode'],targetHeight=0):MultiPolygon {
  if(!(scale>0&&c.range>0&&c.hfov>0&&c.hfov<180))return [];
  const theta=rad(c.direction),u=[Math.sin(theta),-Math.cos(theta)],right=[Math.cos(theta),Math.sin(theta)];
  const count=Math.max(32,Math.ceil(Math.PI/Math.acos(Math.max(-1,1-.005/c.range))));
  let ring:Pair[]=Array.from({length:count},(_,i)=>[Math.cos(i/count*2*Math.PI)*c.range,Math.sin(i/count*2*Math.PI)*c.range]);
  const horizontal=(p:Pair)=>p[0]*u[0]+p[1]*u[1],side=(p:Pair)=>p[0]*right[0]+p[1]*right[1];
  const th=Math.tan(rad(c.hfov/2));
  if(mode==='planar'){
    ring=clip(ring,p=>horizontal(p)*th-side(p)); ring=clip(ring,p=>horizontal(p)*th+side(p));ring=clip(ring,p=>horizontal(p));
  }else{
    const h=c.height-targetHeight;if(h<=0) return [];
    const tilt=rad(c.tilt),tv=Math.tan(rad(c.vfov/2));
    const depth=(p:Pair)=>horizontal(p)*Math.cos(tilt)+h*Math.sin(tilt);
    const vertical=(p:Pair)=>horizontal(p)*Math.sin(tilt)-h*Math.cos(tilt);
    for(const f of [(p:Pair)=>depth(p), (p:Pair)=>depth(p)*th-side(p),(p:Pair)=>depth(p)*th+side(p),(p:Pair)=>depth(p)*tv-vertical(p),(p:Pair)=>depth(p)*tv+vertical(p)])ring=clip(ring,f);
  }
  if(ring.length<3)return [];
  return [close(ring.map(p=>[c.x+p[0]/scale,c.y+p[1]/scale]))];
}
function area(r:Pair[]){return Math.abs(r.reduce((sum,p,i)=>{const q=r[(i+1)%r.length];return sum+p[0]*q[1]-q[0]*p[1];},0)/2);}
export function inside(p:Point,pts:Point[]):boolean {let yes=false;for(let i=0,j=pts.length-1;i<pts.length;j=i++){const a=pts[i],b=pts[j];if(((a.y>p.y)!==(b.y>p.y))&&p.x<(b.x-a.x)*(p.y-a.y)/(b.y-a.y)+a.x)yes=!yes;}return yes;}
const contactEpsilon=.00001; // metres, independent of drawing scale
const normalize=(v:number)=>(v%360+360)%360;
function segmentDistance(p:Point,a:Point,b:Point){const dx=b.x-a.x,dy=b.y-a.y,len=dx*dx+dy*dy;const t=len?Math.max(0,Math.min(1,((p.x-a.x)*dx+(p.y-a.y)*dy)/len)):0;return distance(p,{x:a.x+dx*t,y:a.y+dy*t});}
export type MountSector={start:number;sweep:number};
type MountSegment={a:Point;b:Point;half:number};
function mountGeometry(c:Point&{height:number},walls:Wall[],scale:number,mode:Project['mode']){
  const contacts:MountSegment[]=[], segments:MountSegment[]=[],polygons:Point[][]=[];const rays:number[]=[];
  let error:string|null=null;
  for(const w of walls){
    if(!w.active||mode==='installed'&&(c.height<w.base||(w.top!==null&&c.height>w.top)))continue;
    let onAxis=false,embedded=false;
    for(const [a,b]of wallSegments(w,scale)){
      if(a.x===b.x&&a.y===b.y)continue;
      const segment={a,b,half:w.thickness/2};segments.push(segment);
      const d=segmentDistance(c,a,b)*scale;
      if(d<=contactEpsilon){onAxis=true;contacts.push(segment);for(const q of [a,b])if(distance(c,q)*scale>contactEpsilon){const bearing=angle(c,q);if(!rays.some(r=>Math.abs(normalize(r-bearing+180)-180)<1e-5))rays.push(bearing);}}
      else if(d<=segment.half)embedded=true;
    }
    if(w.kind==='polygon'){const points=wallPoints(w,scale);polygons.push(points);if(!onAxis&&inside(c,points))error='摄像头位于障碍物内部，请移到外侧边线或顶点';}
    if(!onAxis&&embedded)error??='摄像头位于墙体内部，请吸附墙端点或移到墙外';
  }
  if(rays.length===1)rays.push(normalize(rays[0]+180)); // A free wall end still offers two mounting faces.
  rays.sort((a,b)=>a-b);
  const sectors=rays.map((start,i)=>({start,sweep:normalize(rays[(i+1)%rays.length]-start)})).filter(s=>s.sweep>1e-5);
  return {contacts,segments,polygons,sectors,error};
}
const along=(p:Point,bearing:number,length:number):Point=>({x:p.x+Math.sin(rad(bearing))*length,y:p.y-Math.cos(rad(bearing))*length});
export function wallMountState(c:Point&{height:number},walls:Wall[],scale:number,mode:Project['mode']){
  const {sectors,error}=mountGeometry(c,walls,scale,mode);
  return {onWall:!!sectors.length,error};
}
function resolveWallMount(c:Camera,walls:Wall[],scale:number,mode:Project['mode']):{lens:Point;sector?:MountSector;error:string|null}{
  const g=mountGeometry(c,walls,scale,mode);const fail=(error:string)=>({lens:c,error});
  if(g.error)return fail(g.error);
  if(!g.sectors.length)return {lens:c,error:null};
  if(c.mountBearing===undefined)return fail('摄像头位于墙端点或墙边，请先选择观察侧');
  const bearing=c.mountBearing;
  const sector=g.sectors.find(s=>{const offset=normalize(bearing-s.start);return offset>.01&&offset<s.sweep-.01;});
  if(!sector)return fail('观察方向贴着墙线，请点击墙线一侧的区域');
  if(g.polygons.some(p=>inside(along(c,bearing,contactEpsilon*2/scale),p)))return fail('所选区域位于封闭障碍物内，请点击外侧');
  const maxHalf=Math.max(0,...g.contacts.map(s=>s.half));
  if(!maxHalf)return {lens:c,sector,error:null};
  // Keep the drawing anchor on the wall. For a thick wall, cast from just outside its face.
  const blocked=(p:Point,{a,b,half}:MountSegment)=>segmentDistance(p,a,b)*scale<=half+contactEpsilon;
  const limit=(maxHalf*6+contactEpsilon*4)/scale;
  if(g.contacts.some(s=>blocked(along(c,bearing,limit),s)))return fail('观察方向过于贴墙，请点击更开阔的一侧');
  let lo=0,hi=limit;for(let i=0;i<32;i++){const mid=(lo+hi)/2;if(g.contacts.some(s=>blocked(along(c,bearing,mid),s)))lo=mid;else hi=mid;}
  const lens=along(c,bearing,hi+contactEpsilon/scale);
  if(g.segments.some(s=>blocked(lens,s))||g.polygons.some(p=>inside(lens,p)))return fail('所选侧被墙体挡住，请选择其他朝向');
  return {lens,sector,error:null};
}
export function cameraMountPreview(c:Camera,walls:Wall[],scale:number,mode:Project['mode']){return resolveWallMount(c,walls,scale,mode);}
function cameraParametersError(c:Camera,mode:Project['mode'],target:number){
  if(mode==='installed'&&c.height<=target)return '安装高度必须高于观察平面';
  if(c.hfov<=0||c.hfov>=180||c.vfov<=0||c.vfov>=180||c.range<=0)return '视角需在 0～180°之间，距离须大于 0';
  return null;
}
export function cameraInvalid(c:Camera,walls:Wall[],scale:number,mode:Project['mode'],target=0):string|null {
  return cameraParametersError(c,mode,target)||resolveWallMount(c,walls,scale,mode).error;
}
export function coverage(c:Camera,walls:Wall[],scale:number,mode:Project['mode'],target=0):MultiPolygon {
  if(!(scale>0)||cameraParametersError(c,mode,target))return [];
  const anchor=c,mount=resolveWallMount(c,walls,scale,mode);if(mount.error)return [];
  if(mount.lens!==c)c={...c,...mount.lens};
  let base=theoretical(c,scale,mode,target);if(!base.length)return [];
  if(mount.sector){
    const {start,sweep}=mount.sector,steps=Math.ceil(sweep/30), radius=(c.range/scale+distance(anchor,c))*1.1;
    const ring:Pair[]=[[anchor.x,anchor.y]];
    for(let i=0;i<=steps;i++){const p=along(anchor,start+i*sweep/steps,radius);ring.push([p.x,p.y]);}
    base=polygonClipping.intersection(base,close(ring));if(!base.length)return [];
  }
  const shadows:Polygon[]=[]; const far=1e7; const h=c.height-target;
  for(const w of walls.filter(w=>w.active)){
    if(mode==='installed'&&((w.top!==null&&w.top<=target)||w.base>=c.height))continue;
    const low=mode==='planar'?1:Math.max(1,h/(h-Math.max(0,w.base-target)));
    const high=mode==='planar'||w.top===null||w.top>=c.height?far:Math.max(1,h/(h-Math.max(0,w.top-target)));
    const pts=wallPoints(w,scale); let segments=wallSegments(w,scale);
    if(w.thickness>0){const half=w.thickness/2/scale; const extra:[Point,Point][]=[];
      for(const [a,b]of segments){const l=distance(a,b);if(!l)continue;const nx=-(b.y-a.y)/l*half,ny=(b.x-a.x)/l*half;
        const rect=[{x:a.x+nx,y:a.y+ny},{x:b.x+nx,y:b.y+ny},{x:b.x-nx,y:b.y-ny},{x:a.x-nx,y:a.y-ny}];
        rect.forEach((p,i)=>extra.push([p,rect[(i+1)%4]]));if(mode==='planar'||(w.base<=target&&(w.top===null||w.top>target)))shadows.push(close(rect.map(p=>[p.x,p.y])));
      }segments=extra;
    }
    for(const [a,b]of segments){
      const dx=b.x-a.x,dy=b.y-a.y,len2=dx*dx+dy*dy;if(len2<1e-20)continue;
      const t=Math.max(0,Math.min(1,((c.x-a.x)*dx+(c.y-a.y)*dy)/len2));
      if(distance(c,{x:a.x+dx*t,y:a.y+dy*t})*scale>c.range+.02)continue;
      const project=(p:Point,f:number):Pair=>[c.x+(p.x-c.x)*f,c.y+(p.y-c.y)*f];
      const ring=[project(a,low),project(b,low),project(b,high),project(a,high)];if(area(ring)>1e-10)shadows.push(close(ring));
    }
    if(w.kind==='polygon'&&pts.length>=3&&(mode==='planar'||w.base<=target))shadows.push(close(pts.map(p=>[p.x,p.y])));
  }
  if(!shadows.length)return base;
  // Subtract in bounded batches to avoid one large intermediate union and preserve holes.
  let result=base;for(let i=0;i<shadows.length&&result.length;i+=64)result=polygonClipping.difference(result,...shadows.slice(i,i+64));return result;
}
export function multiPath(m:MultiPolygon):string{return m.map(poly=>poly.map(r=>r.map((p,i)=>`${i?'L':'M'}${p[0].toFixed(4)} ${p[1].toFixed(4)}`).join(' ')+'Z').join(' ')).join(' ');}
export function coverageArea(m:MultiPolygon,scale:number){return m.reduce((sum,poly)=>sum+area(poly[0])-poly.slice(1).reduce((s,r)=>s+area(r),0),0)*scale*scale;}
export function containsPoint(m:MultiPolygon,p:Point){return m.some(poly=>inside(p,poly[0].map(([x,y])=>({x,y})))&&!poly.slice(1).some(r=>inside(p,r.map(([x,y])=>({x,y})))));}
