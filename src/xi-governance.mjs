// XI09: explicit offline rehearsal events only. There is no callback or adapter for external effects.
import {PLAN_KEY} from "./xi-formation.mjs";
import {COLLECTIVE_KEY,collectiveView} from "./xi-collective.mjs";
import {HANDOFF_KEY,readXiHandoffs} from "./xi-handoff.mjs";

export const GOVERNANCE_KEY="phimada.xi-governed-rehearsal.v1";
export const GOVERNANCE_SCHEMA="phimada.xi-governed-rehearsal-event.v1";
export const TTL_MS=300000;
const limit=131072, cap=64, enc=new TextEncoder();
const need=(ok,msg)=>{if(!ok)throw Error(msg);};
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const pin=x=>typeof x==="string"&&/^[0-9a-f]{64}$/.test(x);
const time=x=>Number.isSafeInteger(x)&&x>=0&&x<=8_640_000_000_000_000-TTL_MS;
const hash=async value=>Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",
  enc.encode(JSON.stringify(value)))),b=>b.toString(16).padStart(2,"0")).join("");
const terminal=new Set(["declined","expired","revoked","stopped","simulated_observed","simulated_refused","uncertain_hold"]);

function current(data,receipt,frontier){
  const p=receipt.packet.body.binding;
  const view=collectiveView(data.evidence.plans,data.evidence.rows.slice(0,frontier+1),p.formation_sha256);
  return !view.stale&&view.candidate?.sha256===p.candidate_sha256&&view.review?.sha256===p.review_sha256&&
    view.review?.record.input.disposition==="retain_for_local_review";
}
export function currentGovernancePackets(data){
  return data.rows.filter(x=>current(data,x,data.evidence.rows.length-1));
}
export function sessionActions(session,now,confirmed){
  if(!session||terminal.has(session.phase))return [];
  if(session.phase==="proposed")return confirmed?["approve","decline","stop"]:["decline","stop"];
  if(session.phase==="approved"){
    if(now>=session.expires_ms)return ["expire","revoke","stop"];
    return confirmed?["reserve","revoke","stop"]:["revoke","stop"];
  }
  return ["observe_fixture","refuse_fixture","record_unknown","stop"];
}

async function step(data,index,state,rows,packetPin,action,at,frontierPin){
  const receipt=index.handoffs.get(packetPin);
  const frontier=index.frontiers.get(frontierPin);
  const last=rows.at(-1);
  need(pin(packetPin)&&receipt&&Number.isInteger(frontier)&&
    (!last||frontier>=index.frontiers.get(last.record.collective_head)),"Missing or rolled-back evidence frontier.");
  need(time(at)&&(!last||at>=last.record.at_ms),"Invalid rehearsal clock or clock rollback.");
  const packet=receipt.packet, binding=packet.body.binding, target=packet.body.shape_only.reply_to;
  const before=state.get(packetPin)??{phase:"unopened",expires_ms:null,reservations:0,outcome:"none",approval_receipt:null,reservation_receipt:null};
  const saved=state.has(packetPin);
  let next={...before};
  if(["open","approve","reserve"].includes(action))need(current(data,receipt,frontier),"Exact XI07 packet is no longer current.");
  switch(action){
    case "open":
      need(!saved&&![...state.values()].some(s=>s.target===target),
        "This synthetic target already has a session. No replacement or retry is permitted.");
      next.phase="proposed";break;
    case "approve":
    case "decline":
      need(saved&&before.phase==="proposed","Only a proposal can receive a local decision.");
      next.phase=action==="approve"?"approved":"declined";
      next.expires_ms=action==="approve"?at+TTL_MS:null;break;
    case "reserve":
      need(saved&&before.phase==="approved"&&before.reservations===0&&at<before.expires_ms,
        "No current, unspent synthetic approval. An expired, stopped or spent session cannot reserve.");
      next.phase="reserved";next.reservations=1;break;
    case "expire":
      need(saved&&before.phase==="approved"&&at>=before.expires_ms,"The approval has not expired or is no longer active.");
      next.phase="expired";break;
    case "revoke":
      need(saved&&before.phase==="approved","Only an unspent approval can be revoked.");
      next.phase="revoked";break;
    case "stop":
      need(saved&&!terminal.has(before.phase),"The rehearsal is already terminal.");
      next.phase=before.phase==="reserved"?"uncertain_hold":"stopped";
      if(before.phase==="reserved")next.outcome="unknown";
      break;
    case "observe_fixture":
    case "refuse_fixture":
    case "record_unknown":
      need(saved&&before.phase==="reserved"&&before.reservations===1,"Only an unresolved reservation may record an outcome.");
      next.outcome=action==="observe_fixture"?"simulated_observed":action==="refuse_fixture"?"simulated_refused":"unknown";
      next.phase=action==="record_unknown"?"uncertain_hold":next.outcome;break;
    default: throw Error("Unknown rehearsal transition.");
  }
  const record={schema:GOVERNANCE_SCHEMA,classification:"SYNTHETIC_ONLY",authority:"none",delivery:"not_attempted",
    actor:"operator_self_attested",packet_sha256:packetPin,handoff_sha256:receipt.sha256,
    review_sha256:binding.review_sha256,formation_sha256:binding.formation_sha256,source:binding.source,
    collective_head:frontierPin,action,at_ms:at,before:before.phase,after:next.phase,expires_ms:next.expires_ms,
    reservations:next.reservations,outcome:next.outcome,prior_approval:before.approval_receipt,prior_reservation:before.reservation_receipt};
  const prior=last?.sha256??null;
  const row={prior,record,sha256:await hash([GOVERNANCE_KEY,prior,record])};
  if(action==="approve")next.approval_receipt=row.sha256;
  if(action==="reserve")next.reservation_receipt=row.sha256;
  return {row,next:{...next,target,packet},packetPin};
}

const index=data=>({handoffs:new Map(data.rows.map(x=>[x.packet.sha256,x])),
  frontiers:new Map(data.evidence.rows.map((r,i)=>[r.sha256,i]))});

async function replay(raw,data){
  const state=new Map(),rows=[],look=index(data);
  if(raw===null)return {state,rows,look};
  need(typeof raw==="string"&&raw.length<=limit&&enc.encode(raw).length<=limit,"Rehearsal ledger exceeds its byte limit.");
  const list=JSON.parse(raw);
  need(Array.isArray(list)&&list.length>0&&list.length<=cap&&JSON.stringify(list)===raw,"Invalid rehearsal ledger.");
  for(const entry of list){
    const r=entry?.record;
    const played=await step(data,look,state,rows,r?.packet_sha256,r?.action,r?.at_ms,r?.collective_head);
    need(same(entry,played.row),"Rehearsal ledger or provenance could not be reconstructed.");
    state.set(played.packetPin,played.next);rows.push(played.row);
  }
  return {state,rows,look};
}

export async function readXiGovernance({raw,handoffRaw,collectiveRaw,plansRaw,fixture}){
  const data=await readXiHandoffs({raw:handoffRaw,collectiveRaw,plansRaw,fixture});
  const replayed=await replay(raw,data);
  return {data,rows:replayed.rows,sessions:[...replayed.state.values()]};
}
export async function appendXiGovernance({store,raw,handoffRaw,collectiveRaw,plansRaw,fixture,packetPin,action,now,active}){
  const data=await readXiHandoffs({raw:handoffRaw,collectiveRaw,plansRaw,fixture});
  const {state,rows,look}=await replay(raw,data);
  need(rows.length<cap,"Rehearsal ledger is full. Existing evidence is retained.");
  const frontier=data.evidence.rows.at(-1)?.sha256;
  const {row}=await step(data,look,state,rows,packetPin,action,now(),frontier);
  const next=JSON.stringify([...rows,row]);
  need(enc.encode(next).length<=limit,"Rehearsal ledger is full. Existing evidence is retained.");
  const finalTime=now();
  need(time(finalTime)&&finalTime>=row.record.at_ms&&
    (action!=="reserve"||finalTime<row.record.expires_ms),"Clock changed or the local approval expired before save.");
  need(active()&&store.getItem(GOVERNANCE_KEY)===raw&&store.getItem(HANDOFF_KEY)===handoffRaw&&
    store.getItem(COLLECTIVE_KEY)===collectiveRaw&&store.getItem(PLAN_KEY)===plansRaw,
    "Office closed or evidence changed. Re-read the rehearsal.");
  store.setItem(GOVERNANCE_KEY,next);
  return row;
}
