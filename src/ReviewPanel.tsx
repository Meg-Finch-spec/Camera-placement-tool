import type {Issue} from './review';
import type {Item} from './editing';
export default function ReviewPanel({issues,onLocate}:{issues:Issue[];onLocate:(i:Item)=>void}){
 const errors=issues.filter(i=>i.level==='error'),warnings=issues.filter(i=>i.level==='warning');
 return <div className="review-panel"><div className="review-summary"><strong>{errors.length} 项需修正</strong><span>{warnings.length} 项建议核对</span></div><p className="helper">检查现有点位、参数及接入关系，不自动规划网络或修改连接。提醒不阻止示意方案导出；计算及引用错误需要先修正。</p>{!issues.length&&<div className="review-empty">未发现当前规则覆盖的问题。现场条件与预设参数仍需按实际项目校核。</div>}{issues.map((i,index)=><div className={'issue-row '+i.level} key={i.code+'-'+index}><span className="issue-level">{i.level==='error'?'需修正':'核对'}</span><div><b>{i.message}</b><p>{i.detail}</p></div>{i.item&&<button className="subtle-button" onClick={()=>onLocate(i.item!)}>定位对象</button>}</div>)}</div>;
}
