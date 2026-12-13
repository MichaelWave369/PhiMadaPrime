export const voiceKey="phimada.social.assignments.v1";
export const budgets=[64,128,256];
const pin=v=>typeof v==="string"&&/^[a-f0-9]{64}$/.test(v);
const name=v=>typeof v==="string"&&v.length>0&&v.length<=160&&!/[\p{Cc}\p{Cf}]|:cloud|-cloud|ollama\.com\//iu.test(v);
const valid=v=>v&&name(v.model)&&pin(v.digest)&&budgets.includes(v.budget);

export function candidates(snapshot,inventory){
  if(snapshot?.ollama_status!=="advertised_this_refresh"||!Array.isArray(inventory))return [];
  return snapshot.models.filter(m=>m.backend==="ollama-local-endpoint"&&m.availability==="advertised_not_executed"&&
    name(m.name)&&pin(m.sha256)&&Number.isSafeInteger(m.size_bytes)&&m.size_bytes>0&&m.size_bytes<=12*2**30&&
    inventory.some(r=>r.name===m.name&&r.digest===m.sha256&&r.bytes===m.size_bytes));
}
export function ledger(raw){
  if(raw===null)return {version:1,slots:Array(12).fill(null),events:[]};
  if(raw.length>150000)throw Error();
  const v=JSON.parse(raw);
  if(v?.version!==1||!Array.isArray(v.slots)||v.slots.length!==12||!v.slots.every(s=>s===null||valid(s))||
    !Array.isArray(v.events)||v.events.length>96||!v.events.every(e=>Number.isInteger(e?.desk)&&e.desk>=1&&e.desk<=12&&
      Number.isSafeInteger(e.at)&&e.at>=0&&e.at<8640000000000000&&(e.binding===null||valid(e.binding))))throw Error();
  return v;
}
export function assign(v,index,binding,at){
  if(!Number.isInteger(index)||index<0||index>=12||!(binding===null||valid(binding)))throw Error();
  const slots=v.slots.slice();slots[index]=binding;
  return {version:1,slots,events:[{at,desk:index+1,binding},...v.events.slice(0,95)]};
}
export function accepted(reply,id,turn){
  const r=reply?.result,j=reply?.job_receipt;
  return j?.job_id===id&&j.lane==="ollama"&&j.outcome==="succeeded"&&j.cancel_requested===false&&
    r?.authority==="none"&&r.digest===turn.digest&&r.model===turn.model&&r.desk===turn.desk&&
    Number.isInteger(r.tokens)&&r.tokens>0&&r.tokens<=turn.budget&&typeof r.text==="string"&&!!r.text.trim();
}
