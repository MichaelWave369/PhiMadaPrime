// Private M03 evidence. No provider, training, promotion, or transcript writes.
import {canonical} from "./academy-transcript.mjs";
import {identity} from "./first-breath.mjs";
import {OPERATORS} from "./thinktank-model.mjs";
import {exportSkillPack} from "./academy-skillpack.mjs";

const namespace="phimada.academy.transfer.";
const bytes=new TextEncoder();
export const TRANSFER_LIMIT=2*1024*1024;
const small=16384;
const pin=s=>typeof s==="string"&&/^[a-f0-9]{64}$/.test(s);
const uuid=s=>typeof s==="string"&&/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(s);
const line=(s,max)=>typeof s==="string"&&s.trim()===s&&s.length>0&&bytes.encode(s).length<=max&&!/[\u0000-\u001f\u007f]/.test(s);
const answer=s=>typeof s==="string"&&/^-?(?:0|[1-9][0-9]{0,14})(?: -?(?:0|[1-9][0-9]{0,14})){0,3}$/.test(s)&&!s.split(" ").includes("-0");
const shape=(v,keys)=>v&&typeof v==="object"&&!Array.isArray(v)&&Object.keys(v).sort().join(",")===keys;
const need=(ok,message)=>{if(!ok)throw Error(message);};
async function sha(s){
  return Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",bytes.encode(s))),n=>n.toString(16).padStart(2,"0")).join("");
}
const hash=v=>sha(canonical(v));
function size(raw,max){
  need(typeof raw==="string"&&raw.length<=max&&bytes.encode(raw).length<=max,"Transfer packet exceeds the byte limit.");
}
async function encode(kind,body){
  const schema=namespace+kind+".v1";
  return canonical({schema,sha256:await hash([schema,body]),body});
}
async function open(raw,kind,max,expected){
  size(raw,max);
  const packet=JSON.parse(raw);
  need(pin(expected)&&packet?.sha256===expected&&await encode(kind,packet.body)===raw,
    "Transfer bytes or separately supplied digest do not match.");
  return packet;
}
const roles=new Set(OPERATORS.map(({id})=>id));
async function validateExam(b){
  need(shape(b,"authority,commitment,config,desk,id,model,packSha256,profile,question,role,scorer")&&
    b.authority==="none"&&uuid(b.id)&&Number.isInteger(b.desk)&&b.desk>=1&&b.desk<=12&&
    pin(b.profile)&&roles.has(b.role)&&shape(b.model,"digest,name")&&pin(b.model.digest)&&line(b.model.name,160)&&
    line(b.question,2300)&&pin(b.commitment)&&pin(b.packSha256)&&b.scorer==="exact-integers-v1"&&
    shape(b.config,"modules,stage"),"Invalid transfer examination.");
  const pack=JSON.parse(await exportSkillPack(b.config));
  need(pack.sha256===b.packSha256&&!pack.body.fixtures.some(f=>f.questions.some(q=>b.question.includes(q))),
    "Curriculum mismatch or public practice question reused.");
}
export async function createTransferExam(spec,expected){
  need(shape(spec,"config,desk,model,profile,question,role")&&answer(expected),"Invalid examiner inputs.");
  const nonce=Array.from(crypto.getRandomValues(new Uint8Array(32)),x=>x.toString(16).padStart(2,"0")).join("");
  const b={...spec,id:crypto.randomUUID(),authority:"none",scorer:"exact-integers-v1",
    packSha256:JSON.parse(await exportSkillPack(spec.config)).sha256};
  b.commitment=await hash([namespace+"answer.v1",b,nonce,expected]);
  await validateExam(b);
  const exam=await encode("exam",b);
  const key=canonical({schema:namespace+"key.v1",examSha256:JSON.parse(exam).sha256,nonce,expected});
  return {exam,key};
}
export async function inspectTransferExam(raw,expected){
  const packet=await open(raw,"exam",small,expected);
  await validateExam(packet.body);
  return packet;
}
export function transferPrompt(b){
  return "Independent transfer exam "+b.id+"\n"+b.question+
    "\nReply with only the requested integer answers in order, separated by one space. No units or explanation.";
}
export async function matchDesk(b,desk,worker){
  need(b.desk===desk&&b.role===worker.role&&b.profile===await identity(desk,worker),
    "This exam is pinned to a different desk profile.");
}
const terminal=new Set(["failed","timed_out","timed_out_child_stopped","canceled_before_start",
  "canceled_child_stopped","canceled_worker_drained","canceled_worker_unconfirmed","canceled_provider_unconfirmed","interrupted"]);
async function witness(record,raw,max){
  size(raw,max);
  need(shape(record,"data,schema,sha256")&&record.schema==="phimada.dream-desk.history.v1"&&
    pin(record.sha256)&&await sha(raw)===record.sha256&&canonical(JSON.parse(raw))===canonical(record.data),
    "Native receipt witness does not match.");
}
async function outcome(b,bundle){
  const start=bundle?.start, finish=bundle?.finish, s=start?.data, r=s?.request, c=r?.settings;
  need(shape(bundle,"authority,education_witness,finish,missing_finish,schema,start")&&
    bundle.missing_finish==="If missing, no proposal or successful completion is asserted."&&shape(bundle.education_witness,"finish_json,start_json")&&
    bundle.schema==="phimada.dream-desk.portable.v1"&&bundle.authority==="none"&&uuid(s?.job_id)&&
    r?.session_id===b.id&&r.idea===transferPrompt(b)&&r.role===b.role&&r.model===b.model.name&&
    r.mode==="automatic"&&r.output_tokens===2048&&c?.digest===b.model.digest&&c.temperature_tenths===0&&c.context===8192&&
    c.conversation===true&&c.instructions===""&&Array.isArray(c.prior)&&c.prior.length===0,
    "Receipt is not the pinned, unguided exam request.");
  const w=bundle.education_witness;
  await witness(start,w.start_json,65536);
  if(finish===null&&w.finish_json===null)return {status:"interrupted_unconfirmed"};
  await witness(finish,w.finish_json,1100000);
  const a=finish.data.admission,p=finish.data.proposal;
  need(finish.data.start_sha256===start.sha256&&a?.schema==="phimada.admission.receipt.v1"&&
    a.job_id===s.job_id&&a.lane==="ollama","Mismatched finish or admission receipt.");
  if(terminal.has(a.outcome)&&p===null)return {status:a.outcome};
  need(a.outcome==="succeeded"&&a.cancel_requested===false&&p?.model===b.model.name&&p.role===b.role&&
    p.observed_model_digest===b.model.digest&&p.classification==="OLLAMA_RESPONSE_UNVERIFIED_PROPOSAL"&&
    p.dispatch_authority===false&&p.merge_authority===false&&typeof p.response==="string"&&p.requested_tokens===2048&&
    p.runtime?.provider==="ollama_loopback"&&p.runtime.mode==="automatic"&&p.runtime.requested_context_tokens===8192,
    "Provider, completion, model, or authority mismatch.");
  return {status:p.completion==="STOP_REPORTED"&&p.response.trim()?"gradable":"unconfirmed_completion",
    completion:p.completion,response:p.response};
}
export async function captureTransfer(exam,bundle){
  await outcome(exam.body,bundle);
  const raw=await encode("submission",{authority:"none",examSha256:exam.sha256,bundle});
  size(raw,TRANSFER_LIMIT);
  return raw;
}
export async function gradeTransfer(examRaw,examPin,submissionRaw,submissionPin,keyRaw){
  const exam=await inspectTransferExam(examRaw,examPin);
  const {body}=await open(submissionRaw,"submission",TRANSFER_LIMIT,submissionPin);
  need(shape(body,"authority,bundle,examSha256")&&body.authority==="none"&&body.examSha256===exam.sha256,
    "Submission does not belong to this exam.");
  const result=await outcome(exam.body,body.bundle);
  size(keyRaw,small);
  const key=JSON.parse(keyRaw),{commitment,...spec}=exam.body;
  need(shape(key,"examSha256,expected,nonce,schema")&&key.schema===namespace+"key.v1"&&key.examSha256===exam.sha256&&
    pin(key.nonce)&&answer(key.expected)&&canonical(key)===keyRaw&&
    await hash([namespace+"answer.v1",spec,key.nonce,key.expected])===commitment,"Examiner key does not open the frozen commitment.");
  return encode("verdict",{authority:"none",qualification:"none",examSha256:exam.sha256,
    submissionSha256:submissionPin,expected:key.expected,
    observedStatus:result.status,completion:result.completion??null,
    result:result.status!=="gradable"?"not_gradable":result.response.trim()===key.expected?"exact_on_this_exam":"mismatch"});
}
