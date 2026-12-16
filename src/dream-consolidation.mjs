// Private portable experience archive. It is not ORI semantic memory or authority.
import {canonical} from "./academy-transcript.mjs";
export const DREAM_EXPERIENCE_LIMIT=12*1024*1024;
export const DREAM_EXPERIENCE_SCHEMA="phimada.dream-desk.experience.v1";
const need=(ok,msg)=>{if(!ok)throw Error(msg);};
const bytes=s=>new TextEncoder().encode(s);
const pin=s=>typeof s==="string"&&/^[a-f0-9]{64}$/.test(s);
const uuid=s=>typeof s==="string"&&/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(s);
const term=new Set(["failed","timed_out","timed_out_child_stopped","canceled_before_start","canceled_child_stopped",
  "canceled_worker_drained","canceled_worker_unconfirmed","canceled_provider_unconfirmed","interrupted"]);
const digest=async s=>Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",bytes(s))),
  n=>n.toString(16).padStart(2,"0")).join("");
async function witness(record,raw,max){
  need(record?.schema==="phimada.dream-desk.history.v1"&&pin(record.sha256)&&typeof raw==="string"&&
    raw.length<=max&&bytes(raw).length<=max&&await digest(raw)===record.sha256&&
    canonical(JSON.parse(raw))===canonical(record.data),"Dream Desk witness mismatch.");
}
async function project(bundle){
  const start=bundle?.start,f=bundle?.finish,w=bundle?.education_witness;
  need(bundle?.schema==="phimada.dream-desk.portable.v1"&&bundle.authority==="none"&&w,"Expected an original Dream Desk education witness.");
  await witness(start,w.start_json,65536);
  const {job_id,request:r,requested_unix_ms}=start.data;
  need(uuid(job_id)&&uuid(r?.session_id)&&typeof r.model==="string"&&typeof r.role==="string"&&
    Number.isSafeInteger(requested_unix_ms)&&requested_unix_ms>=0,"Invalid Dream Desk request identity.");
  const modelDigest=r.settings?.digest??null;
  need(modelDigest===null||pin(modelDigest),"Invalid observed model pin.");
  const evidence={jobId:job_id,sessionId:r.session_id,recordedRequestUnixMs:requested_unix_ms,role:r.role,
    model:r.model,advertisedModelDigest:modelDigest,startSha256:start.sha256,finishSha256:null,
    outcome:"interrupted_unconfirmed",completion:null};
  if(f===null){
    need(w.finish_json===null,"Unexpected finish witness.");
    return evidence;
  }
  await witness(f,w.finish_json,1100000);
  const a=f.data.admission,p=f.data.proposal;
  need(f.data.start_sha256===start.sha256&&a?.schema==="phimada.admission.receipt.v1"&&a.lane==="ollama"&&
    a.job_id===job_id,"Dream Desk finish is not linked to this request.");
  evidence.finishSha256=f.sha256;evidence.outcome=a.outcome;
  if(term.has(a.outcome)){need(p===null,"Failed request cannot supply a successful proposal.");return evidence;}
  need(a.outcome==="succeeded"&&a.cancel_requested===false&&p?.model===r.model&&p.role===r.role&&
    p.requested_tokens===r.output_tokens&&p.runtime?.mode===r.mode&&
    p.classification==="OLLAMA_RESPONSE_UNVERIFIED_PROPOSAL"&&p.dispatch_authority===false&&p.merge_authority===false&&
    typeof p.response==="string"&&["STOP_REPORTED","TOKEN_LIMIT_REACHED","COMPLETION_UNCONFIRMED"].includes(p.completion)&&
    (p.completion!=="STOP_REPORTED"||p.response.trim())&&
    (modelDigest===null||(p.observed_model_digest===modelDigest&&p.runtime?.requested_context_tokens===r.settings.context&&
       p.runtime?.provider==="ollama_loopback")),"Invalid or incompatible proposal witness.");
  evidence.completion=p.completion;
  return evidence;
}
export async function consolidateDream(bundles,note){
  need(Array.isArray(bundles)&&bundles.length>=1&&bundles.length<=4,"Select one to four Dream Desk requests.");
  need(typeof note==="string"&&note.trim()===note&&note.length>0&&bytes(note).length<=1000&&!note.includes("\0"),
    "Write a human interpretation of 1–1,000 UTF-8 bytes.");
  const inputs=await Promise.all(bundles.map(async bundle=>({observation:await project(bundle),original:bundle})));
  inputs.sort((a,b)=>a.observation.jobId<b.observation.jobId?-1:a.observation.jobId===b.observation.jobId?0:1);
  need(new Set(inputs.map(x=>x.observation.jobId)).size===inputs.length,"Duplicate source job.");
  const body={authority:"none",classification:"retained_experience_not_semantic_fact",promotion:"none",
    interpretation:{kind:"human_note_unverified",text:note},sources:inputs};
  const raw=canonical({schema:DREAM_EXPERIENCE_SCHEMA,body,sha256:await digest(canonical([DREAM_EXPERIENCE_SCHEMA,body]))});
  need(bytes(raw).length<=DREAM_EXPERIENCE_LIMIT,"Experience archive exceeds 12 MiB.");
  return raw;
}
export async function verifyDreamExperience(raw,expected){
  need(pin(expected)&&typeof raw==="string"&&raw.length<=DREAM_EXPERIENCE_LIMIT&&bytes(raw).length<=DREAM_EXPERIENCE_LIMIT,
    "A bounded experience file and separate digest are required.");
  const packet=JSON.parse(raw);
  need(packet?.schema===DREAM_EXPERIENCE_SCHEMA&&packet.sha256===expected&&Array.isArray(packet.body?.sources)&&
    packet.body.sources.length<=4,"Different experience digest or schema.");
  const reference=await consolidateDream(packet.body.sources.map(x=>x.original),packet.body.interpretation?.text);
  need(reference===raw,"Experience archive is not a canonical projection of the witnesses.");
  return JSON.parse(reference);
}
