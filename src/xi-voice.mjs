// XI04: a human-authored synthetic draft, never a participant response.
import {PLAN_KEY,readXiPlans} from "./xi-formation.mjs";

export const VOICE_KEY="phimada.xi-individual-voice.v1";
export const VOICE_SCHEMA="phimada.xi-individual-draft.v1";
const encoder=new TextEncoder();
const require=(ok,message)=>{if(!ok)throw Error(message);};
const digest=async value=>Array.from(new Uint8Array(await crypto.subtle.digest(
  "SHA-256",encoder.encode(JSON.stringify(value)))),b=>b.toString(16).padStart(2,"0")).join("");
const equal=(a,b)=>JSON.stringify(a)===JSON.stringify(b);

export function individualPlans(plans){
  return plans.filter(({plan})=>plan.body.mode==="individual");
}
export function draftTarget(plans,planPin){
  const plan=individualPlans(plans).find(x=>x.plan.sha256===planPin)?.plan;
  require(plan,"Choose a sealed Individual formation.");
  const id=plan.body.participants[0].id;
  return {plan,slot:plan.body.roster.participants.find(p=>p.id===id)};
}

async function makeDraft(plans,rows,planPin,body){
  const {plan,slot}=draftTarget(plans,planPin);
  require(typeof body==="string"&&body.length<=4096&&body.trim().length>0&&encoder.encode(body).length<=4096&&
    !/[\u0000-\u0008\u000B-\u001F\u007F-\u009F\p{Cf}\p{Cs}]/u.test(body),"Draft must be 1–4096 UTF-8 bytes of plain text.");
  const same=rows.filter(x=>x.record.formation_sha256===planPin);
  require(!same.some(x=>x.record.text===body),"This exact draft already exists for this formation.");
  const record={schema:VOICE_SCHEMA,classification:"SYNTHETIC_ONLY",authorship:"operator_self_attested",
    participant_response:false,authority:"none",delivery:"not_attempted",formation_sha256:planPin,
    source:plan.body.source,slot_id:slot.id,revision:same.length+1,supersedes:same.at(-1)?.sha256??null,text:body};
  const prior=rows.at(-1)?.sha256??null;
  return {prior,record,sha256:await digest([VOICE_KEY,prior,record])};
}
export async function readXiVoice(raw,plansRaw,fixture){
  const plans=await readXiPlans(plansRaw,fixture);
  if(raw===null)return {plans,rows:[]};
  require(typeof raw==="string"&&raw.length<=262144&&encoder.encode(raw).length<=262144,"Draft history exceeds its size limit.");
  const records=JSON.parse(raw);
  require(Array.isArray(records)&&records.length>0&&records.length<=32&&JSON.stringify(records)===raw,"Invalid draft history.");
  const rows=[];
  for(const row of records){
    const canonical=await makeDraft(plans,rows,row?.record?.formation_sha256,row?.record?.text);
    require(equal(canonical,row),"Draft history or provenance could not be reconstructed.");
    rows.push(canonical);
  }
  return {plans,rows};
}
export async function prepareXiDraft({raw,plansRaw,fixture,planPin,body}){
  const {plans,rows}=await readXiVoice(raw,plansRaw,fixture);
  require(rows.length<32,"Draft history is full; no prior evidence was removed.");
  return makeDraft(plans,rows,planPin,body);
}
export async function appendXiDraft({store,raw,plansRaw,fixture,preview,active}){
  const draft=await prepareXiDraft({raw,plansRaw,fixture,planPin:preview?.record?.formation_sha256,body:preview?.record?.text});
  require(equal(draft,preview),"The draft differs from its reviewed preview.");
  const next=JSON.stringify([...(raw===null?[]:JSON.parse(raw)),draft]);
  require(encoder.encode(next).length<=262144,"Draft history is full; no prior evidence was removed.");
  require(active()&&store.getItem(PLAN_KEY)===plansRaw&&store.getItem(VOICE_KEY)===raw,
    "Office closed or reviewed history changed. Read history and preview again.");
  store.setItem(VOICE_KEY,next);
  return draft;
}
