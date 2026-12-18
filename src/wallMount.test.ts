import {expect,it} from 'vitest';
import {cameraInvalid,cameraMountPreview,containsPoint,coverage,coverageArea,wallMountState} from './geometry';
import {emptyProject,makeCamera,upgradeProject,fromModel,type Point,type Wall} from './model';
import {readArchive,projectArchive} from './storage';
import {buildSvg} from './exporters';
const line=(a:Point,b:Point,extra:Partial<Wall>={}):Wall=>({id:'w',name:'墙',kind:'line',active:true,thickness:0,base:0,top:null,points:[a,b],...extra});
const origin={x:0,y:0};
const east=line(origin,{x:10,y:0}),cam={...makeCamera(origin,[]),direction:45,hfov:140,range:10};
it('requires a wall side at a lone endpoint, then keeps the anchor and clips the open FOV to the chosen side',()=>{
 expect(cameraInvalid(cam,[east],1,'planar')).toContain('选择观察侧');
 const c={...cam,mountBearing:0},m=coverage(c,[east],1,'planar');
 expect(cameraInvalid(c,[east],1,'planar')).toBeNull();expect(coverageArea(m,1)).toBeGreaterThan(0);
 expect(containsPoint(m,{x:3,y:-4})).toBe(true);expect(containsPoint(m,{x:7,y:1})).toBe(false);expect(c.x).toBe(0);expect(c.y).toBe(0);
 const south=coverage({...c,direction:135,mountBearing:180},[east],1,'planar');expect(containsPoint(south,{x:3,y:4})).toBe(true);expect(containsPoint(south,{x:7,y:-1})).toBe(false);
});
it('picks the same local angular region at a joined wall corner even when the lens direction is adjusted',()=>{
 const south=line(origin,{x:0,y:10});const c={...cam,mountBearing:135,direction:110,hfov:160};
 const result=coverage(c,[east,south],1,'planar');expect(containsPoint(result,{x:3,y:2})).toBe(true);expect(containsPoint(result,{x:3,y:-2})).toBe(false);
 expect(cameraMountPreview({...c,mountBearing:90},[east,south],1,'planar').error).toContain('贴着墙线');
});
it('accepts the exterior of a polygon vertex, while rejecting the interior and cameras embedded in the solid',()=>{
 const box={...east,kind:'polygon' as const,points:[origin,{x:6,y:0},{x:6,y:6},{x:0,y:6}]};
 expect(cameraInvalid({...cam,mountBearing:135},[box],1,'planar')).toContain('封闭障碍物内');
 const c={...cam,direction:225,mountBearing:225};expect(containsPoint(coverage(c,[box],1,'planar'),{x:-5,y:5})).toBe(true);
 expect(cameraInvalid({...c,x:1,y:1},[box],1,'planar')).toContain('内部');
});
it('casts from the selected face of a thick wall and still subtracts the next wall shadow',()=>{
 const thick={...east,thickness:.4},ahead=line({x:-8,y:-5},{x:8,y:-5});const c={...cam,direction:0,mountBearing:0,hfov:90};
 const mount=cameraMountPreview(c,[thick,ahead],1,'planar');expect(mount.error).toBeNull();expect(mount.lens.y).toBeLessThan(-.2);expect(mount.lens.y).toBeGreaterThan(-.201);
 const m=coverage(c,[thick,ahead],1,'planar');expect(containsPoint(m,{x:0,y:-4})).toBe(true);expect(containsPoint(m,{x:0,y:-6})).toBe(false);expect(c.y).toBe(0);
});
it('ignores disabled and low walls that do not touch the lens height in installed mode',()=>{
 expect(wallMountState(cam,[{...east,active:false}],1,'planar').onWall).toBe(false);
 expect(wallMountState(cam,[{...east,top:1}],1,'installed').onWall).toBe(false);
 expect(cameraInvalid(cam,[{...east,top:1}],1,'installed')).toBeNull();
 const c={...cam,direction:0,mountBearing:0,tilt:45,vfov:60};expect(containsPoint(coverage(c,[{...east,top:4}],1,'installed'),{x:0,y:-3})).toBe(true);
});
it('recognizes the actual endpoint of a curved wall',()=>{
 const curve={...east,kind:'curve' as const,points:[origin,{x:4,y:0},{x:7,y:5}]};
 expect(wallMountState(cam,[curve],1,'planar').onWall).toBe(true);expect(coverage({...cam,mountBearing:0},[curve],1,'planar').length).toBeGreaterThan(0);
});
it('preserves the side in a portable project and exports the clipped result',()=>{
 const p=emptyProject();p.scale=.1;upgradeProject(p);const c=fromModel({x:300,y:300},p,p.models![0].id);c.direction=0;c.mountBearing=0;p.cameras=[c];p.walls=[line(c,{x:700,y:300})];
 const restored=readArchive(projectArchive(p));expect(restored.cameras[0].mountBearing).toBe(0);expect(buildSvg(restored)).toContain('id="coverage-'+c.id+'"><path d="M');
});
