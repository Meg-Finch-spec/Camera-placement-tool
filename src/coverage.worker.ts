/// <reference lib="webworker" />
import { coverage, theoretical, multiPath, coverageArea, cameraInvalid, wallError } from './geometry';
import type { Project } from './model';
import {activityRegion} from './activity';
import {modelVisible} from './models';
import polygonClipping, { type MultiPolygon } from 'polygon-clipping';
self.onmessage=(event:MessageEvent<{project:Project;revision:number}>)=>{
  const {project:p,revision}=event.data;const results:Record<string,{path:string;theory:string;area:number;error:string|null;reachable:string}>={};
  try{for(const w of p.walls.filter(w=>w.active)){const error=wallError(w);if(error)throw new Error(error);}if(p.scale)for(const c of p.cameras.filter(c=>modelVisible(p,c))){
    const error=cameraInvalid(c,p.walls,p.scale,p.mode,p.targetHeight);const visible=error?[]:coverage(c,p.walls,p.scale,p.mode,p.targetHeight);
    let reachable='';
    if(p.layers.reachable&&c.showActivity!==false)reachable=multiPath(activityRegion(c,p.scale,p.mode,p.targetHeight));
    results[c.id]={path:multiPath(visible),theory:multiPath(theoretical(c,p.scale,p.mode,p.targetHeight)),area:coverageArea(visible,p.scale),error,reachable};
  }self.postMessage({revision,results});}catch(e){self.postMessage({revision,error:e instanceof Error?e.message:String(e)});}
};
