// Private, append-only educational evidence. No execution, payroll or staffing interface.
import {exercise,evaluate,lesson,readPlan,courses} from "./academy.mjs";
import {identity} from "./first-breath.mjs";

const schema="phimada.academy.transcript.v1", version="academy-v1";
const ids=["systems","statistics","scheduling","memory","experiments","verification"];
const hex=/^[0-9a-f]{64}$/, uuid=/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
const terminal=new Set(["failed","timed_out","timed_out_child_stopped","canceled_before_start",
  "canceled_child_stopped","canceled_worker_drained","canceled_worker_unconfirmed",
  "canceled_provider_unconfirmed","interrupted"]);
const bytes=new TextEncoder(), limit=3*1024*1024, cap=192;
export const MAX_TRANSCRIPT_BYTES=limit;
const bad=()=>{throw Error("Invalid or incompatible educational evidence.");};
const check=(v)=>{if(!v)bad();};
const line=(s,n=300)=>typeof s==="string"&&s.trim().length>0&&bytes.encode(s).length<=n&&!/[\x00-\x1f\x7f]/.test(s);
const pin=s=>typeof s==="string"&&hex.test(s);
const keys=(o,k)=>o!==null&&typeof o==="object"&&!Array.isArray(o)&&Object.keys(o).sort().join(",")===k;
const same=(a,b)=>canonical(a)===canonical(b);
export function canonical(v,depth=0) {
  if(depth>32)bad();
  if(v===null||typeof v==="boolean"||typeof v==="string"||Number.isFinite(v))return JSON.stringify(v);
  if(Array.isArray(v))return "["+v.map(x=>canonical(x,depth+1)).join(",")+"]";
  if(v&&typeof v==="object")return "{"+Object.keys(v).sort().map(k=>JSON.stringify(k)+":"+canonical(v[k],depth+1)).join(",")+"}";
  bad();
}
const sha=async text=>Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",bytes.encode(text))),
  n=>n.toString(16).padStart(2,"0")).join("");
const hash=v=>sha(canonical(v));
async function witness(record,raw,max){
  check(pin(record?.sha256)&&typeof raw==="string"&&raw.length<=max&&bytes.encode(raw).length<=max&&
    await sha(raw)===record.sha256&&same(JSON.parse(raw),record.data));
}
export const transcriptKey=desk=>{
  check(Number.isInteger(desk)&&desk>=1&&desk<=12);
  return "phimada.academy.transcript.v1."+desk;
};
export function parseTranscript(raw){
  check(typeof raw==="string"&&raw.length<=limit&&bytes.encode(raw).length<=limit);
  const parsed=JSON.parse(raw);
  // The exported format is canonical. Refuse duplicate keys and alternate encodings.
  check(canonical(parsed)===raw);
  return parsed;
}
const profileKeys="name,role";
function profileOK(profile){
  check(keys(profile,profileKeys)&&line(profile.name,96)&&profile.name.length<=24&&line(profile.role,32));
}
function curriculum(config){
  check(keys(config,"modules,stage")&&Array.isArray(config.modules)&&courses.length===ids.length);
  lesson(config);
  return {version,courseIds:config.modules.map(i=>ids[i]),config};
}

export async function examEvent(desk,profile,config,set,row,bundle){
  profileOK(profile);
  const run=await exercise(desk,profile,config,set), req=bundle?.start?.data?.request,s=req?.settings;
  const a=bundle?.finish?.data?.admission,p=bundle?.finish?.data?.proposal;
  check(bundle?.schema==="phimada.dream-desk.portable.v1"&&bundle.authority==="none"&&
    pin(bundle.start?.sha256)&&uuid.test(row.job_id)&&uuid.test(row.session_id)&&bundle.start.data?.job_id===row.job_id&&
    req?.session_id===row.session_id&&req.idea===run.idea&&req.role===run.role&&req.model===row.model&&
    line(row.model,160)&&pin(s?.digest)&&req.mode==="automatic"&&req.output_tokens===2048&&
    s.context===8192&&s.temperature_tenths===0&&s.conversation===true&&Array.isArray(s.prior)&&s.prior.length===0&&
    ["",run.instructions].includes(s.instructions)&&row.session_id.startsWith(run.code+(s.instructions?"-a":"-b")));
  const w=bundle.education_witness;
  check(keys(w,"finish_json,start_json"));
  await witness(bundle.start,w.start_json,65536);
  if(bundle.finish===null)check(w.finish_json===null);
  else await witness(bundle.finish,w.finish_json,1100000);
  const arm=s.instructions?"guided":"baseline";
  let result;
  if(row.outcome==="interrupted_unconfirmed"){
    check(bundle.finish===null);
    result="interrupted_unconfirmed";
  }else{
    check(pin(bundle.finish?.sha256)&&bundle.finish.data.start_sha256===bundle.start.sha256&&
      a?.schema==="phimada.admission.receipt.v1"&&a.job_id===row.job_id&&a.lane==="ollama"&&a.outcome===row.outcome);
    if(terminal.has(row.outcome)){
      check(p===null);
      result=row.outcome;
    } else {
      check(row.outcome==="succeeded"&&a.cancel_requested===false&&p?.model===row.model&&p.role===req.role&&
        p.observed_model_digest===s.digest&&p.classification==="OLLAMA_RESPONSE_UNVERIFIED_PROPOSAL"&&
        p.dispatch_authority===false&&p.merge_authority===false&&typeof p.response==="string"&&
        p.requested_tokens===2048&&p.runtime?.provider==="ollama_loopback"&&
        p.runtime.mode===req.mode&&p.runtime.requested_context_tokens===s.context);
      if(p.completion==="STOP_REPORTED"&&p.response.trim()){
        result=evaluate(run,row,bundle).exact?"exact":"mismatch";
      }else result="unverified_completion";
    }
  }
  return {kind:"exam",profile,curriculum:curriculum(config),set,arm,
    model:{name:row.model,digest:s.digest},result,expected:run.answer,
    source:{job_id:row.job_id,session_id:row.session_id,model:row.model,outcome:row.outcome},bundle};
}

export async function validateTranscript(data,desk){
  transcriptKey(desk);
  check(keys(data,"authority,desk,events,schema")&&data.schema===schema&&data.desk===desk&&data.authority==="none"&&
    Array.isArray(data.events)&&data.events.length<=cap);
  let parent=null, current=null;
  const jobs=new Set(),sessions=new Set(),finishes=new Set(),prior=new Map(),corrected=new Set();
  for(const rec of data.events){
    check(keys(rec,"event,parent,sha256")&&rec.parent===parent&&pin(rec.sha256)&&!prior.has(rec.sha256)&&
      rec.sha256===await hash([schema,desk,parent,rec.event]));
    const e=rec.event;
    switch(e?.kind){
      case "profile":
        check(keys(e,"kind,profile,profileDigest"));profileOK(e.profile);
        check(e.profileDigest===await identity(desk,e.profile)&&!same(e.profile,current));
        current=e.profile;break;
      case "plan":
        check(keys(e,"curriculum,kind,origin")&&current!==null&&
          ["legacy-previous","legacy-current","operator-observed"].includes(e.origin)&&
          same(e.curriculum,curriculum(e.curriculum.config)));
        if(e.origin!=="operator-observed")
          check(prior.size===1||(prior.size===2&&[...prior.values()].at(-1).origin==="legacy-previous"&&e.origin==="legacy-current"));
        break;
      case "exam":{
        check(same(e.profile,current)&&same(e,await examEvent(desk,e.profile,e.curriculum.config,e.set,e.source,e.bundle)));
        const finish=e.bundle.finish?.sha256;
        check(!jobs.has(e.source.job_id)&&!sessions.has(e.source.session_id)&&(!finish||!finishes.has(finish)));
        jobs.add(e.source.job_id);sessions.add(e.source.session_id);if(finish)finishes.add(finish);break;
      }
      case "milestone":{
        const target=prior.get(e.target);
        check(keys(e,"kind,note,target")&&line(e.note)&&target?.kind==="exam"&&target.arm==="baseline"&&
          target.result==="exact"&&same(target.profile,current)&&!corrected.has(e.target)&&
          ![...prior.values()].some(p=>p.kind==="milestone"&&p.target===e.target));
        break;
      }
      case "correction":{
        const target=prior.get(e.target);
        check(keys(e,"kind,note,target")&&line(e.note)&&["exam","milestone","plan"].includes(target?.kind)&&!corrected.has(e.target));
        corrected.add(e.target);break;
      }
      default:bad();
    }
    prior.set(rec.sha256,e);parent=rec.sha256;
  }
  return data;
}

export async function readTranscript(store,desk){
  const raw=store.getItem(transcriptKey(desk));
  const data=raw===null?{schema,desk,authority:"none",events:[]}:await validateTranscript(parseTranscript(raw),desk);
  return {raw,data};
}
export async function snapshotEvents(store,desk,profile,current,existing){
  profileOK(profile);
  const out=[],previousProfile=existing.events.findLast(r=>r.event.kind==="profile")?.event.profile??null;
  if(!same(previousProfile,profile))out.push({kind:"profile",profile,profileDigest:await identity(desk,profile)});
  const plan=readPlan(store,desk);
  if(!existing.events.length&&plan.raw!==null){
    out.push({kind:"plan",curriculum:curriculum(plan.previous),origin:"legacy-previous"},
      {kind:"plan",curriculum:curriculum(plan.current),origin:"legacy-current"});
  }
  const latest=existing.events.findLast(r=>r.event.kind==="plan");
  const last=out.findLast(e=>e.kind==="plan")??latest?.event;
  const withdrawn=latest&&existing.events.some(r=>r.event.kind==="correction"&&r.event.target===latest.sha256);
  const c=curriculum(current);
  if(!last||!same(last.curriculum,c)||withdrawn)
    out.push({kind:"plan",curriculum:c,origin:"operator-observed"});
  return out;
}
async function commit(store,desk,raw,data,guard){
  const encoded=canonical(data);
  parseTranscript(encoded);
  await validateTranscript(data,desk);
  if(!guard()||store.getItem(transcriptKey(desk))!==raw)throw Error("Transcript changed or office closed. Reopen and review.");
  // A single replacement; on quota or storage failure nothing is removed.
  store.setItem(transcriptKey(desk),encoded);
  return {raw:encoded,data};
}
export async function appendTranscript(store,desk,raw,events,guard=()=>true){
  const existing=await readTranscript(store,desk);
  if(existing.raw!==raw||!events.length||events.length>cap)throw Error("No new records, or transcript changed. Reopen and review.");
  const data={...existing.data,events:[...existing.data.events]};
  for(const event of events){
    const parent=data.events.at(-1)?.sha256??null;
    data.events.push({parent,event,sha256:await hash([schema,desk,parent,event])});
  }
  return commit(store,desk,raw,data,guard);
}
export async function restoreTranscript(store,desk,raw,backup,guard=()=>true){
  const existing=await readTranscript(store,desk);
  if(existing.raw!==raw)throw Error("Transcript changed. Reopen and review.");
  const data=await validateTranscript(parseTranscript(backup),desk);
  if(data.events.length<=existing.data.events.length||
    !existing.data.events.every((r,i)=>r.sha256===data.events[i].sha256))
    throw Error("Backup is duplicate, older or divergent. Existing evidence was not overwritten.");
  return commit(store,desk,raw,data,guard);
}
