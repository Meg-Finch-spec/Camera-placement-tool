import type {Project} from './model';
export const degrees=(n:number)=>(n%360+360)%360;
export const azimuth=(p:Project,screen:number)=>degrees(screen-(p.compass?.angle||0));
export const screenDirection=(p:Project,bearing:number)=>degrees(bearing+(p.compass?.angle||0));
export const display=(p:Project)=>({iconSize:26,textSize:12,iconOpacity:1,textOpacity:1,...p.display});
export const compass=(p:Project)=>({angle:0,x:Math.max(40,p.plan.width-65),y:65,size:40,visible:true,...p.compass});
export function compassSvg(p:Project){const c=compass(p);return c.visible?`<g data-compass="true" transform="translate(${c.x} ${c.y}) rotate(${c.angle})" fill="#243b54"><path d="M0 ${-c.size*.6}L${-c.size*.22} ${c.size*.4}L0 ${c.size*.2}L${c.size*.22} ${c.size*.4}Z" fill="white" stroke="#243b54" stroke-width="1.5"/><path d="M0 ${-c.size*.6}V${c.size*.2}L${-c.size*.22} ${c.size*.4}Z"/><text y="${-c.size*.8}" text-anchor="middle" font-size="${c.size*.32}" font-weight="bold">N</text></g>`:'';}
