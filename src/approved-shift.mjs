// A finite list of operator-selected assignments. Never interpret a reply as a command.
const pin=s=>typeof s==="string"&&/^[0-9a-f]{64}$/.test(s);
export const eligible=t=>t.stage==="queued"&&Array.isArray(t.history)&&
  t.history.every(e=>e.change.kind==="moved")&&new TextEncoder().encode(t.brief).length<=4096;

export function prepare(board,ids,model){
  if(!board||!pin(board.head)||!Number.isInteger(board.count)||board.count+ids.length>512||
     !Array.isArray(ids)||!ids.length||ids.length>3||new Set(ids).size!==ids.length||
     !model?.name||!pin(model.digest))throw Error("Choose one installed model and one to three fresh queued briefs. Check inbox capacity.");
  const tasks=ids.map(id=>{
    const t=board.tasks.find(t=>t.id===id);
    if(!t||!eligible(t))throw Error("Assignment changed. Review the inbox.");
    return {id,desk:t.desk,worker:t.worker,role:t.role,brief:t.brief};
  });
  return {head:board.head,tasks,model:model.name,digest:model.digest};
}

export async function execute(plan,{read,sessions,run,link,stopped,progress,capacity,paused=()=>false}){
  const guard=()=>{if(stopped())throw Error("Stopped. Inspect Dream Desk history for any in-flight request.");};
  let head=plan.head;
  const ids=plan.tasks.map(t=>t.id);
  if(!ids.length||ids.length>3||new Set(ids).size!==ids.length)throw Error("Invalid shift size.");
  for(const [index,t] of plan.tasks.entries()){
    guard();
    progress(index,"Checking history");
    const history=await sessions();
    guard();
    if(!Array.isArray(history)||history.length+ids.length-index>64||history.some(x=>ids.slice(index).includes(x.session_id)))
      throw Error("Prior attempt or full history. Review Dream Desk before assigning a new task.");
    const current=await read();
    guard();
    if(current?.head!==head||JSON.stringify(prepare(current,[t.id],{name:plan.model,digest:plan.digest}).tasks[0])!==JSON.stringify(t))
      throw Error("Inbox changed. Review again.");
    if(plan.budget){
      await capacity(plan);
      guard();
    }
    progress(index,"Requesting local reply");
    const result=await run({taskId:t.id,head,model:plan.model,digest:plan.digest});
    guard();
    const j=result?.job_receipt;
    if(j?.lane!=="ollama"||j.outcome!=="succeeded"||j.cancel_requested!==false||!j.job_id||
       result.classification!=="OLLAMA_RESPONSE_UNVERIFIED_PROPOSAL"||result.observed_model_digest!==plan.digest||
       result.model!==plan.model||result.role!==t.role||result.requested_tokens!==2048||
       result.dispatch_authority!==false||result.merge_authority!==false||result.completion!=="STOP_REPORTED"||
       typeof result.response!=="string"||!result.response.trim())
      throw Error("Incomplete or unexpected reply. Inspect Dream Desk history.");
    progress(index,"Linking verified record");
    const next=await link(t.id,{kind:"reply",jobId:j.job_id},head);
    const c=next?.tasks?.find(x=>x.id===t.id)?.history?.at(-1)?.change;
    if(!pin(next?.head)||next.head===head||next.count!==current.count+1||
       c?.kind!=="replied"||c.jobId!==j.job_id||!pin(c.digest))
      throw Error("Link unconfirmed. Inspect the inbox and Dream Desk before proceeding.");
    head=next.head;
    progress(index,"Linked for review",c.digest,head,result.runtime);
    guard();
    if(paused()&&index+1<ids.length)return "paused";
  }
}
