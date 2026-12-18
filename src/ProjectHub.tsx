import {useEffect,useState} from 'react';
import {recentProjects,snapshots,loadVaultProject,type Snapshot} from './projectVault';
import type {Project} from './model';
export default function ProjectHub({p,onLoad,onCheckpoint,notify}:{p:Project;onLoad:(p:Project)=>Promise<void>;onCheckpoint:()=>Promise<void>;notify:(s:string)=>void}){
 const [recent,setRecent]=useState<Awaited<ReturnType<typeof recentProjects>>>([]),[points,setPoints]=useState<Snapshot[]>([]),[busy,setBusy]=useState(false);
 const refresh=async()=>{setRecent(await recentProjects());setPoints(await snapshots(p.id));};
 useEffect(()=>{refresh().catch(e=>notify(String(e)));},[p.id]);
 const job=async(fn:()=>Promise<void>)=>{setBusy(true);try{await fn();await refresh();}catch(e){notify(String(e));}finally{setBusy(false);}};
 return <div className="project-hub"><p className="dialog-lead">自动恢复保存在本机应用数据中；“保存工程 / 另存为”才会写入独立 .cmoni 文件。最近项目与文件备份分开管理。</p><div className="hub-columns"><section><h3>最近项目</h3>{!recent.length&&<p>暂无已保存的项目。</p>}{recent.map(r=><button className="hub-row" disabled={busy} key={r.id} onClick={()=>job(async()=>{const next=await loadVaultProject(r.id);if(next)await onLoad(next);})}><b>{r.name}</b><small>{r.cameras} 台摄像机 · {new Date(r.updatedAt).toLocaleString()}</small><span>{r.path||'尚未另存为工程文件'}</span>{r.id===p.id&&<em>当前项目</em>}</button>)}</section><section><div className="hub-section-head"><h3>当前项目恢复点</h3><button disabled={busy} className="subtle-button" onClick={()=>job(onCheckpoint)}>建立恢复点</button></div><p className="helper">每个项目最多保留 5 个恢复点。自动编辑恢复为最新状态；恢复旧版本前会先保留当前状态。</p>{points.map(s=><button key={s.id} className="hub-row" disabled={busy} onClick={()=>job(()=>onLoad(structuredClone(s.project)))}><b>{new Date(s.at).toLocaleString()}</b><small>{s.project.cameras.length} 个点位 · {s.project.walls.length} 个遮挡物</small><span>恢复此版本</span></button>)}</section></div></div>;
}
