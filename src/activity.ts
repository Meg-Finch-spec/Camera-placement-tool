import polygonClipping,{type MultiPolygon} from 'polygon-clipping';
import type {Camera,Project} from './model';
import {theoretical} from './geometry';
import {isMovable} from './models';
// Mechanical envelope, independent of occlusion. Current coverage is clipped by walls separately.
export function activityRegion(c:Camera,scale:number,mode:Project['mode'],target:number):MultiPolygon{
 if(!isMovable(c))return [];
 const pan=Math.max(0,Math.min(360,c.panRange)),vertical=Math.max(0,Math.min(180,c.tiltRange??90));
 if(mode==='planar'){
  const sweep=Math.min(360,pan+c.hfov),r=c.range/scale,steps=Math.max(32,Math.ceil(sweep*Math.PI/180/Math.max(.001,2*Math.acos(Math.max(-1,1-.005/c.range)))));
  const ring:[number,number][]=sweep<360?[[c.x,c.y]]:[];
  for(let i=0;i<=steps;i++){const a=(c.direction-sweep/2+sweep*i/steps)*Math.PI/180;ring.push([c.x+Math.sin(a)*r,c.y-Math.cos(a)*r]);}ring.push(ring[0]);return [[ring]];
 }
 const panSteps=Math.max(1,Math.ceil(pan/Math.min(15,c.hfov/2))),tiltSteps=mode==='installed'?Math.max(1,Math.ceil(vertical/Math.min(15,c.vfov/2))):0;
 const tilts=tiltSteps?Array.from({length:tiltSteps+1},(_,i)=>Math.max(-89,Math.min(90,c.tilt-vertical/2+vertical*i/tiltSteps))):[c.tilt];
 let result:MultiPolygon=[];
 for(const tilt of [...new Set(tilts)])for(let i=0;i<=panSteps;i++){
  const region=theoretical({...c,tilt,direction:c.direction-pan/2+pan*i/panSteps},scale,mode,target).map(poly=>poly.map(ring=>ring.map(([x,y])=>[Math.round(x*1e6)/1e6,Math.round(y*1e6)/1e6] as [number,number])));if(region.length)result=result.length?polygonClipping.union(result,region):region;
 }return result;
}
