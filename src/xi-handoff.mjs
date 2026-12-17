// XI07 defines a fixture-only review artifact, never an executable wire request.
import {PLAN_KEY} from "./xi-formation.mjs";
import {COLLECTIVE_KEY,collectivePlans,collectiveView,readXiCollective} from "./xi-collective.mjs";

export const HANDOFF_KEY="phimada.xi-offline-handoff-history.v1";
export const HANDOFF_SCHEMA="phimada.xi-offline-reply-candidate.v1";
const enc=new TextEncoder(),maxPacket=16384,maxHistory=262144;
const need=(ok,msg)=>{if(!ok)throw Error(msg);};
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const pin=x=>typeof x==="string"&&/^[0-9a-f]{64}$/.test(x);
const sha=async x=>Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",enc.encode(JSON.stringify(x)))),
  b=>b.toString(16).padStart(2,"0")).join("");

function eligible(v){return !!(v.candidate&&!v.stale&&v.review?.record.input.disposition==="retain_for_local_review");}
export function eligibleHandoffPlans({plans,rows}){
  return collectivePlans(plans).filter(({plan})=>eligible(collectiveView(plans,rows,plan.sha256)));
}
async function project({plans,rows},formationPin){
  const v=collectiveView(plans,rows,formationPin);
  need(eligible(v),"An exact, current XI05 review retained for local review is required.");
  const {source}=v.plan.body,{text,format}=v.candidate.record.input;
  const reply_to=source.source_id;
  need(Number.isSafeInteger(reply_to)&&reply_to>0,"Synthetic reply target must be a positive safe integer.");
  const binding={formation_sha256:v.plan.sha256,source,candidate_sha256:v.candidate.sha256,review_sha256:v.review.sha256,
    contribution_sha256:v.refs,dissent_sha256:v.dissent,missing_slots:v.missing,coverage:v.candidate.record.detail.coverage,
    format,attribution:"operator_self_attested"};
  const request_id="xi07-"+(await sha([HANDOFF_SCHEMA,binding,text])).slice(0,56);
  const shape_only={text,reply_to,request_id};
  need(enc.encode(text).length<=4096&&enc.encode(JSON.stringify(shape_only)).length<=32768,"Fixture projection exceeds the body limit.");
  const body={classification:"SYNTHETIC_FIXTURE_ONLY",destination_scope:"pinned_fixture_not_live_address",
    authority:"none",live_transport:"disabled",bridge_review:"not_performed",delivery:"not_attempted",
    request_id_scope:"local_rehearsal_no_server_idempotency_claim",binding,shape_only};
  const packet={schema:HANDOFF_SCHEMA,body,sha256:await sha([HANDOFF_SCHEMA,body])};
  need(enc.encode(JSON.stringify(packet)).length<=maxPacket,"Fixture review packet exceeds its limit.");
  return packet;
}
export async function previewXiHandoff({collectiveRaw,plansRaw,fixture,formationPin}){
  return project(await readXiCollective(collectiveRaw,plansRaw,fixture),formationPin);
}
async function historicalPacket(evidence,packet){
  const idx=evidence.rows.findIndex(r=>r.sha256===packet?.body?.binding?.review_sha256);
  need(idx>=0,"Exact replay review evidence is missing.");
  const rebuilt=await project({...evidence,rows:evidence.rows.slice(0,idx+1)},packet?.body?.binding?.formation_sha256);
  need(same(rebuilt,packet),"Packet differs from the reviewed synthetic evidence.");
  return rebuilt;
}
export async function verifyXiHandoff({packetRaw,expectedPin,collectiveRaw,plansRaw,fixture}){
  need(pin(expectedPin)&&typeof packetRaw==="string"&&packetRaw.length<=maxPacket&&
    enc.encode(packetRaw).length<=maxPacket,"Bounded packet and separately supplied pin required.");
  const packet=JSON.parse(packetRaw);
  need(packet?.sha256===expectedPin&&JSON.stringify(packet)===packetRaw,"Packet encoding or separately supplied pin differs.");
  const evidence=await readXiCollective(collectiveRaw,plansRaw,fixture);
  await historicalPacket(evidence,packet);
  const v=collectiveView(evidence.plans,evidence.rows,packet.body.binding.formation_sha256);
  return {sha256:packet.sha256,scope:eligible(v)&&v.review.sha256===packet.body.binding.review_sha256?"current_candidate":"historical_only",
    authority:"none",delivery:"not_attempted"};
}
async function history(raw,evidence){
  if(raw===null)return [];
  need(typeof raw==="string"&&raw.length<=maxHistory&&enc.encode(raw).length<=maxHistory,"Handoff history exceeds its byte limit.");
  const list=JSON.parse(raw);
  need(Array.isArray(list)&&list.length>0&&list.length<=16&&JSON.stringify(list)===raw,"Invalid local handoff history.");
  let prior=null;
  const seen=new Set();
  for(const r of list){
    const packet=await historicalPacket(evidence,r?.packet);
    const record={prior,packet,disposition:"retained_for_offline_handoff",authority:"none"};
    need(!seen.has(packet.sha256)&&same({...record,sha256:await sha([HANDOFF_KEY,record])},r),"Invalid or duplicate handoff receipt.");
    seen.add(packet.sha256);prior=r.sha256;
  }
  return list;
}
export async function readXiHandoffs({raw,collectiveRaw,plansRaw,fixture}){
  const evidence=await readXiCollective(collectiveRaw,plansRaw,fixture);
  const rows=await history(raw,evidence);
  return {evidence,rows};
}
export async function appendXiHandoff({store,raw,collectiveRaw,plansRaw,fixture,preview,active}){
  const {rows,evidence}=await readXiHandoffs({raw,collectiveRaw,plansRaw,fixture});
  const packet=await project(evidence,preview?.body?.binding?.formation_sha256);
  need(same(preview,packet),"Exact packet changed. Review again.");
  need(rows.length<16&&!rows.some(r=>r.packet.sha256===packet.sha256),"Duplicate packet or handoff history is full.");
  const record={prior:rows.at(-1)?.sha256??null,packet,disposition:"retained_for_offline_handoff",authority:"none"};
  const receipt={...record,sha256:await sha([HANDOFF_KEY,record])};
  const next=JSON.stringify([...rows,receipt]);
  need(enc.encode(next).length<=maxHistory,"Handoff history is full; no evidence was removed.");
  need(active()&&store.getItem(HANDOFF_KEY)===raw&&store.getItem(PLAN_KEY)===plansRaw&&store.getItem(COLLECTIVE_KEY)===collectiveRaw,
    "Office closed or reviewed history changed. Read and review again.");
  store.setItem(HANDOFF_KEY,next);
  return receipt;
}
