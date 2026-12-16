// XI05: local, operator-authored synthetic workshops. No participant is contacted.
import {PLAN_KEY,readXiPlans} from "./xi-formation.mjs";

export const COLLECTIVE_KEY="phimada.xi-collective-voice.v1";
export const COLLECTIVE_SCHEMA="phimada.xi-collective-event.v1";
export const positions=Object.freeze({proposal:"Proposal",concern:"Concern",dissent:"Dissent"});
export const formats=Object.freeze({synthesis:"Synthesis",summary:"Deliberation summary"});
const enc=new TextEncoder(),limit=262144,maxEvents=64;
const req=(ok,msg)=>{if(!ok)throw Error(msg);};
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const hash=async value=>Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",
  enc.encode(JSON.stringify(value)))),b=>b.toString(16).padStart(2,"0")).join("");
const exactly=(obj,keys)=>obj&&Object.keys(obj).sort().join(",")===keys;
const validText=s=>typeof s==="string"&&s.length<=4096&&s.trim().length>0&&enc.encode(s).length<=4096&&
  !/[\u0000-\u0008\u000B-\u001F\u007F-\u009F\p{Cf}\p{Cs}]/u.test(s);

export const collectivePlans=plans=>plans.filter(({plan})=>["team","executive","full"].includes(plan.body.mode)&&plan.body.participants.length>=2);
export function collectiveView(plans,rows,pin){
  const plan=collectivePlans(plans).find(({plan})=>plan.sha256===pin)?.plan;
  req(plan,"Choose a sealed formation with at least two selected slots.");
  const history=rows.filter(({record})=>record.formation_sha256===pin);
  const notes=plan.body.participants.map(({id})=>history.findLast(({record})=>record.kind==="contribution"&&record.input.slot===id)).filter(Boolean);
  const refs=notes.map(x=>x.sha256);
  const dissent=notes.filter(x=>x.record.input.position==="dissent").map(x=>x.sha256);
  const covered=new Set(notes.map(x=>x.record.input.slot));
  const missing=plan.body.participants.filter(x=>!covered.has(x.id)).map(x=>x.id);
  const candidate=history.findLast(x=>x.record.kind==="candidate")??null;
  const stale=!!candidate&&!same(refs,candidate.record.detail.refs);
  const review=candidate&&!stale?history.findLast(x=>x.record.kind==="review"&&x.record.input.candidate===candidate.sha256)??null:null;
  const slots=plan.body.participants.map(x=>plan.body.roster.participants.find(p=>p.id===x.id));
  return {plan,slots,notes,refs,dissent,missing,candidate,stale,review,history};
}

async function nextRow(plans,rows,pin,input){
  const v=collectiveView(plans,rows,pin);
  let detail;
  if(input?.kind==="contribution"){
    req(exactly(input,"kind,position,slot,text")&&v.slots.some(s=>s.id===input.slot)&&
      Object.hasOwn(positions,input.position)&&validText(input.text),"Invalid slot, position or plain-text contribution.");
    const old=v.history.filter(x=>x.record.kind==="contribution"&&x.record.input.slot===input.slot);
    req(!old.some(x=>x.record.input.position===input.position&&x.record.input.text===input.text),"Duplicate contribution.");
    detail={revision:old.length+1,supersedes:old.at(-1)?.sha256??null};
    input={kind:input.kind,slot:input.slot,position:input.position,text:input.text};
  }else if(input?.kind==="candidate"){
    req(exactly(input,"format,kind,refs,text")&&Object.hasOwn(formats,input.format)&&validText(input.text),
      "Select a draft format and enter valid plain text.");
    req(v.refs.length>0&&same(input.refs,v.refs),"Candidate must cite every current contribution in formation order.");
    detail={refs:v.refs,dissent_refs:v.dissent,missing_slots:v.missing,
      coverage:v.missing.length?"partial":"all_slots_have_operator_notes",supersedes:v.candidate?.sha256??null};
    input={kind:input.kind,format:input.format,refs:v.refs,text:input.text};
    req(!v.history.some(x=>x.record.kind==="candidate"&&same(x.record.input,input)),"Duplicate collective draft.");
  }else if(input?.kind==="review"){
    req(exactly(input,"candidate,disposition,kind")&&["retain_for_local_review","return_for_revision"].includes(input.disposition),
      "Invalid human review disposition.");
    req(v.candidate&&v.candidate.sha256===input.candidate&&!v.stale&&!v.review,
      "Review requires the latest unreviewed candidate with unchanged contributions.");
    detail={refs:v.refs,dissent_refs:v.dissent,missing_slots:v.missing};
    input={kind:input.kind,candidate:input.candidate,disposition:input.disposition};
  }else throw Error("Unknown collective event.");
  const record={schema:COLLECTIVE_SCHEMA,kind:input.kind,classification:"SYNTHETIC_ONLY",authorship:"operator_self_attested",
    participant_response:false,authority:"none",delivery:"not_attempted",formation_sha256:pin,source:v.plan.body.source,input,detail};
  const prior=rows.at(-1)?.sha256??null;
  return {prior,record,sha256:await hash([COLLECTIVE_KEY,prior,record])};
}

export async function readXiCollective(raw,plansRaw,fixture){
  const plans=await readXiPlans(plansRaw,fixture);
  if(raw===null)return {plans,rows:[]};
  req(typeof raw==="string"&&raw.length<=limit&&enc.encode(raw).length<=limit,"Collective history exceeds its byte limit.");
  const saved=JSON.parse(raw),rows=[];
  req(Array.isArray(saved)&&saved.length>0&&saved.length<=maxEvents&&JSON.stringify(saved)===raw,"Invalid collective history.");
  for(const entry of saved){
    const reconstructed=await nextRow(plans,rows,entry?.record?.formation_sha256,entry?.record?.input);
    req(same(reconstructed,entry),"Collective history or provenance could not be reconstructed.");
    rows.push(reconstructed);
  }
  return {plans,rows};
}
export async function previewXiCollective({raw,plansRaw,fixture,pin,input}){
  const {plans,rows}=await readXiCollective(raw,plansRaw,fixture);
  req(rows.length<maxEvents,"Collective history is at capacity. No evidence was removed.");
  return nextRow(plans,rows,pin,input);
}
export async function appendXiCollective({store,raw,plansRaw,fixture,preview,active}){
  const fresh=await previewXiCollective({raw,plansRaw,fixture,pin:preview?.record?.formation_sha256,input:preview?.record?.input});
  req(same(fresh,preview),"The event differs from its reviewed preview.");
  const next=JSON.stringify([...(raw===null?[]:JSON.parse(raw)),fresh]);
  req(enc.encode(next).length<=limit,"Collective history is at capacity. No evidence was removed.");
  req(active()&&store.getItem(PLAN_KEY)===plansRaw&&store.getItem(COLLECTIVE_KEY)===raw,
    "Office closed or reviewed history changed. Read history and preview again.");
  store.setItem(COLLECTIVE_KEY,next);
  return fresh;
}
