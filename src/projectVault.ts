import {get,update} from 'idb-keyval';
import type {Project} from './model';
export type Snapshot={id:string;projectId:string;at:string;name:string;project:Project};
type Vault={version:1;activeId:string;heads:Record<string,Project>;snapshots:Snapshot[];paths:Record<string,string>;fileRevisions?:Record<string,string>};
const key='camera-moni-vault-v1';
const fresh=():Vault=>({version:1,activeId:'',heads:{},snapshots:[],paths:{}});
export async function saveToVault(p:Project,checkpoint=false){await update<Vault>(key,old=>{const v=old||fresh();v.activeId=p.id;v.heads[p.id]=p;const previous=v.snapshots.filter(s=>s.projectId===p.id).at(-1);if(checkpoint||!previous||Date.now()-Date.parse(previous.at)>120000){if(!previous||previous.project.updatedAt!==p.updatedAt)v.snapshots.push({id:crypto.randomUUID(),projectId:p.id,at:new Date().toISOString(),name:p.name,project:p});const own=v.snapshots.filter(s=>s.projectId===p.id);if(own.length>5){const keep=new Set(own.slice(-5).map(s=>s.id));v.snapshots=v.snapshots.filter(s=>s.projectId!==p.id||keep.has(s.id));}while(v.snapshots.length>1&&JSON.stringify(v.snapshots).length>60e6)v.snapshots.shift();}return v;});}
export async function loadFromVault(){const v=await get<Vault>(key);return v?.heads[v.activeId];}
export async function recentProjects(){const v=await get<Vault>(key);return Object.values(v?.heads||{}).sort((a,b)=>b.updatedAt.localeCompare(a.updatedAt)).map(p=>({id:p.id,name:p.name,updatedAt:p.updatedAt,cameras:p.cameras.length,path:v?.paths[p.id]||''}));}
export async function loadVaultProject(id:string){const v=await get<Vault>(key);return v?.heads[id];}
export async function snapshots(id:string){const v=await get<Vault>(key);return (v?.snapshots||[]).filter(s=>s.projectId===id).reverse();}
export async function rememberPath(id:string,path:string){await update<Vault>(key,old=>{const v=old||fresh();v.paths[id]=path;return v;});}
export async function knownPath(id:string){return (await get<Vault>(key))?.paths[id]||'';}

export async function rememberFileRevision(id:string,revision:string){await update<Vault>(key,old=>{const v=old||fresh();v.fileRevisions??={};v.fileRevisions[id]=revision;return v;});}
export async function knownFileRevision(id:string){return (await get<Vault>(key))?.fileRevisions?.[id]||'';}
