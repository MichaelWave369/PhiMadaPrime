// Persist only deliberate defaults. Never put prompts, instructions, or replies in WebView storage.
const KEY="phimada.dream.defaults.v1";
export function readDefaults(){
  try{
    const p=JSON.parse(localStorage.getItem(KEY));
    if(!p||!["brainc","gaia","vessie","pocketbrain"].includes(p.role)||
        !["cpu","automatic","gpu_preferred"].includes(p.mode)||
        ![2048,4096,8192].includes(p.outputTokens)||![4096,8192,16384].includes(p.context)||
        p.context<2*p.outputTokens||!Number.isInteger(p.temperature)||p.temperature<0||p.temperature>10||
        typeof p.conversation!=="boolean"||typeof p.model!=="string"||!p.model||p.model.length>160||
        !/^[0-9a-f]{64}$/.test(p.digest))return null;
    return p;
  }catch{return null;}
}
export function saveDefaults({role,model,digest,mode,context,outputTokens,temperature,conversation}){
  localStorage.setItem(KEY,JSON.stringify({role,model,digest,mode,context,outputTokens,temperature,conversation}));
}
export function chooseModel(rows,pin){
  if(pin)return rows.find(r=>r.name===pin.model&&r.digest===pin.digest)?.name??"";
  return rows.find(r=>r.name==="qwen3:4b")?.name??rows[0]?.name??"";
}
export function asContext(record,sessionId){
  const turn=record.start.data;
  const proposal=record.finish?.data?.proposal;
  if(turn.request.session_id!==sessionId||proposal?.completion!=="STOP_REPORTED"||
     !/^[0-9a-f]{64}$/.test(record.finish.sha256))throw Error("Choose a completed reply from the current session.");
  return {job_id:turn.job_id,finish_sha256:record.finish.sha256,question:turn.request.idea,answer:proposal.response,model:proposal.model};
}
