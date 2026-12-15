import exams from "./aptitude.json" with {type:"json"};
import exercises from "./first-breath.json" with {type:"json"};
import {sourceReply} from "./mission.mjs";
import {metrics} from "./model-routing.mjs";

const pin=s=>typeof s==="string"&&/^[a-f0-9]{64}$/.test(s);
const prefix=(desk,aptitude=false)=>(aptitude?"fa12":"fb11")+String(desk).padStart(2,"0");
export async function identity(desk,worker){
  if(!Number.isInteger(desk)||desk<1||desk>12||!worker?.name?.trim()||!worker.role)
    throw Error("Check the desk profile.");
  const bytes=new TextEncoder().encode(JSON.stringify([desk,worker.name,worker.role]));
  return Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",bytes)),b=>b.toString(16).padStart(2,"0")).join("");
}
export function prompt({desk,profile,session}){
  if(session.startsWith("fa12"))return "Aptitude v1 · Desk "+desk+" · profile "+profile+"\n"+exams[desk-1][0]+
    "\nAnswer in at most 180 words. Show reasoning and checks. Do not identify yourself or claim execution.";
  return "First Breath v1 · Desk "+desk+" · profile "+profile+"\n"+exercises[desk-1][0]+
    "\nReply only with FB-"+session+" followed by a single space and the integer answer.";
}
export async function prepareTest(desk,worker,m,aptitude=false){
  if(!pin(m?.digest)||!m.name||!Number.isSafeInteger(m.bytes)||m.bytes<=0)throw Error("Choose a verified local model.");
  return {desk,profile:await identity(desk,worker),role:worker.role,session:prefix(desk,aptitude)+crypto.randomUUID().slice(6),
    model:m.name,digest:m.digest,budget:{modelBytes:m.bytes,ramGib:4,vramGib:0}};
}
// Never show an approval for a stale model, session or inconsistent capacity.
export function reviewPreview(test,reply){
  const s=reply?.sample;
  const pair=(free,total)=>Number.isSafeInteger(total)&&total>0&&Number.isSafeInteger(free)&&free>=0&&free<=total;
  if(reply?.schema!=="phimada.first-breath.preview.v1"||reply.authority!=="none"||
     reply.session!==test.session||reply.digest!==test.digest||reply.model!==test.model||
     !Number.isInteger(reply.free_slots)||reply.free_slots<1||reply.free_slots>64||
     s?.hold!==null||!pair(s.available,s.total)||!Number.isSafeInteger(s.required)||
     s.required<test.budget.modelBytes||s.available<s.required||
     !(s.gpu===null||(Array.isArray(s.gpu)&&s.gpu.length===2&&pair(...s.gpu))))
    throw Error("Local checks could not be confirmed. Refresh models and preview again.");
  return {test,sample:s,slots:reply.free_slots};
}
export function assess(test,summary,bundle,aptitude=false){
  const {role,model,session,digest,desk}=test;
  const r=bundle?.start?.data?.request,s=r?.settings,p=bundle?.finish?.data?.proposal;
  const record={jobId:summary.job_id,digest:bundle?.finish?.sha256};
  const text=sourceReply(record,{id:session,role,brief:prompt(test)},bundle).trim();
  if(!session.startsWith(prefix(desk,aptitude))||summary.session_id!==session||summary.outcome!=="succeeded"||
    !pin(digest)||s?.digest!==digest||r.model!==model||p.model!==model||p.observed_model_digest!==digest||
    p.classification!=="OLLAMA_RESPONSE_UNVERIFIED_PROPOSAL"||r.mode!=="automatic"||r.output_tokens!==2048||
    p.requested_tokens!==2048||s.context!==8192||s.temperature_tenths!==0||s.instructions!==""||
    s.conversation!==true||!Array.isArray(s.prior)||s.prior.length||p.runtime?.provider!=="ollama_loopback"||
    p.runtime.requested_context_tokens!==8192||p.runtime.mode!=="automatic")
    throw Error("Identity, session or runtime mismatch.");
  const marker="FB-"+session;
  const status=aptitude?"Response recorded":!text.startsWith(marker+" ")||text.indexOf("FB-",1)>=0?"Marker mismatch":
    text===marker+" "+exercises[desk-1][1]?"Exact response":"Answer or format mismatch";
  return {status,session,profile:test.profile,job:record.jobId,finish:record.digest,
    at:summary.requested_unix_ms,model,digest,stats:metrics(p.runtime,test)};
}
export async function dashboard(profiles,model,history,recover,aptitude=false){
  const rows=[];
  for(const [i,worker] of profiles.entries()){
    const desk=i+1;
    const m=Array.isArray(model)?model[i]:model;
    if(!m){
      rows.push({desk,worker:worker.name,role:worker.role,status:"Unavailable"});
      continue;
    }
    const recent=history.find(h=>h.session_id.startsWith(prefix(desk,aptitude))&&h.model===m.name);
    let result={status:"Untested"};
    if(recent){
      try{
        if(history.filter(h=>h.session_id===recent.session_id).length!==1)throw Error();
        const test={desk,role:worker.role,model:m.name,digest:m.digest,profile:await identity(desk,worker),session:recent.session_id};
        result=assess(test,recent,await recover(recent.job_id),aptitude);
      }catch{result={status:"Recheck history",job:recent.job_id};}
    }
    rows.push({desk,worker:worker.name,role:worker.role,...result});
  }
  return rows;
}
