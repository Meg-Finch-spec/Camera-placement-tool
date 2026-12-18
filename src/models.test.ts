import {it,expect,vi} from 'vitest';
import {catalogModel} from './catalog';
import {emptyProject,makeCamera} from './model';
import {upgradeProject,fromModel,updateModel,modelVisible} from './models';
import {activityRegion} from './activity';
import {containsPoint,coverageArea} from './geometry';
import {buildSvg} from './exporters';
import {projectArchive,readArchive} from './storage';

it.each([
  () => new Response(null, { status: 404 }),
  () => new Response('<html></html>', { headers: { 'Content-Type': 'text/html' } }),
])('can add a catalog preset without a local product photo', async (response) => {
  vi.stubGlobal('fetch', vi.fn(async () => response()));
  try {
    const model = await catalogModel('R6');
    expect(model.name).toBe('R6');
    expect(model.hfov).toBeCloseTo(103.1);
    expect(model.productImage).toBeUndefined();
  } finally {
    vi.unstubAllGlobals();
  }
});
it('migrates old projects once and retains model identity on save/restore',()=>{const p=emptyProject();p.cameras.push(makeCamera({x:0,y:0},[]));upgradeProject(p);const ids=p.models!.map(m=>m.id);upgradeProject(p);expect(p.models!.map(m=>m.id)).toEqual(ids);expect(readArchive(projectArchive(p))).toEqual(p);});
it('numbers within models and keeps the same icon/color for a model',()=>{const p=upgradeProject(emptyProject()),m=p.models![0];const a=fromModel({x:0,y:0},p,m.id);p.cameras.push(a);const b=fromModel({x:10,y:10},p,m.id);p.cameras.push(b);expect([a.sequence,b.sequence]).toEqual([1,2]);updateModel(p,m.id,{color:'#123456',name:'R6'});expect(p.cameras.map(c=>c.color)).toEqual(['#123456','#123456']);expect(p.cameras.map(c=>c.number)).toEqual(['R6-1','R6-2']);});
it('defaults moving cameras to both shadow and dashed display',()=>{const p=upgradeProject(emptyProject());const c=fromModel({x:0,y:0},p,p.models!.find(m=>m.type==='ptz')!.id);expect(c.showCoverage).toBe(true);expect(c.showActivity).toBe(true);});
it('projects a full horizontal activity envelope independently of walls',()=>{const p=upgradeProject(emptyProject()),c=fromModel({x:0,y:0},p,p.models!.find(m=>m.type==='ptz')!.id);c.range=10;c.panRange=360;const a=activityRegion(c,1,'planar',0);expect(containsPoint(a,{x:-8,y:0})).toBe(true);expect(containsPoint(a,{x:8,y:0})).toBe(true);expect(containsPoint(a,{x:11,y:0})).toBe(false);});
it('uses vertical travel in installed projection',()=>{const p=upgradeProject(emptyProject()),c=fromModel({x:0,y:0},p,p.models!.find(m=>m.type==='ptz')!.id);c.panRange=0;c.tilt=60;c.vfov=20;c.tiltRange=0;const a=activityRegion(c,1,'installed',0);c.tiltRange=60;const b=activityRegion(c,1,'installed',0);expect(coverageArea(b,1)).toBeGreaterThan(coverageArea(a,1));});
it('exports the four display combinations and respects model layer visibility',()=>{const p=upgradeProject(emptyProject());p.scale=1;const c=fromModel({x:200,y:200},p,p.models!.find(m=>m.type==='ptz')!.id);p.cameras.push(c);for(const [fill,dash]of [[true,true],[true,false],[false,true],[false,false]]){c.showCoverage=fill;c.showActivity=dash;const svg=buildSvg(p);expect(svg.includes(`id="coverage-${c.id}"`)).toBe(fill);expect(svg.includes(`data-activity="${c.id}"`)).toBe(dash);}p.models!.find(m=>m.id===c.modelId)!.visible=false;expect(modelVisible(p,c)).toBe(false);expect(buildSvg(p)).not.toContain(`camera-${c.id}`);});
