import {briefs,jobs} from "./mission.mjs";
import {kind,trace} from "./peer-review.mjs";

export const groups=["Feasibility","Compute","Memory & models","Integration"];
const replies=t=>t.history.filter(e=>e.change.kind==="replied").map(e=>e.change);
function sourceId(t){
  if(kind(t)==="review")return t.brief.split("\n")[1]?.replace(/^Source task /,"");
  if(kind(t)==="correction"){
    try{return JSON.parse(t.brief.split("\n")[1]).sourceTask;}catch{return null;}
  }
}
export function roster(tasks){
  return briefs.map((brief,i)=>{
    const header=brief.split(" · Proposed specialty:")[0]+" ·";
    const matches=tasks.filter(t=>t.brief.startsWith(header));
    const row={desk:i+1,title:jobs[i][0],checks:[],ready:false};
    if(!matches.length)return {...row,status:"Unassigned"};
    const [task]=matches;
    if(matches.length!==1||task.desk!==row.desk||task.brief!==brief)return {...row,status:"Check assignment"};
    const linked=replies(task);
    const state=!["queued","active"].includes(task.stage)?"Held or archived":
      !linked.length?"Awaiting proposal":linked.length>1?"Check multiple replies":"Needs peer handoff";
    return {...row,id:task.id,worker:task.worker,status:state};
  });
}
export async function audit(board,recover){
  if(!/^[a-f0-9]{64}$/.test(board?.head)||!Array.isArray(board.tasks)||board.tasks.length>96)
    throw Error("Refresh the local inbox.");
  const rows=roster(board.tasks);
  for(const row of rows){
    if(row.status!=="Needs peer handoff")continue;
    const related=board.tasks.filter(t=>sourceId(t)===row.id);
    for(const t of related){
      const check={id:t.id,desk:t.desk,type:kind(t)};
      row.checks.push(check);
      const links=replies(t);
      if(links.length!==1){
        check.status=links.length?"Ambiguous replies":"Awaiting reply";
        continue;
      }
      try{
        const {source,reviewer,revised}=await trace(board.tasks,t,links[0],recover);
        if(source.task.id!==row.id||!source.fresh)throw Error();
        check.receipts=[source,reviewer,...(revised?[revised]:[])].map(x=>({
          desk:x.task.desk,finish:x.record.digest,model:x.digest
        }));
        check.closing=closing(source.text);
        check.distinct=source.digest!==reviewer.digest;
        check.status=check.distinct?"Different fingerprints":"Same fingerprint";
      }catch{check.status="Evidence unavailable or inconsistent";}
    }
    if(!row.checks.length)continue;
    row.ready=row.checks.every(c=>c.receipts)&&row.checks.some(c=>c.type==="review"&&c.distinct);
    row.status=row.ready?"Ready for human review":row.checks.some(c=>!c.receipts)?"Inspect dependencies":"Needs different model";
  }
  return {head:board.head,rows};
}
export function decision(report,head,action,note){
  if(!report||report.head!==head||!["Hold","Request revisions","Approve synthesis plan"].includes(action)||
    !note.trim()||note.length>600)throw Error("Recheck evidence and enter a short reason.");
  if(action==="Approve synthesis plan"&&(report.rows.length!==12||!report.rows.every(r=>r.ready)))
    throw Error("Resolve outstanding dependencies first.");
  return {head,action,note:note.trim(),authority:"none",utc:new Date().toISOString()};
}

// Only count an explicit closing line. Never infer consent from a model response.
export function closing(text){
  const last=text.trim().split(/\r?\n/).at(-1).trim();
  const labels=last.match(/\b(GO TO BASELINE|REVISE|HOLD)\b/g);
  return labels?.length===1&&last.startsWith(labels[0])?labels[0]:"Unclear";
}
