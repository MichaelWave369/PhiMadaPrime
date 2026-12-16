// M06 is a local review session, never scheduler state.
import {inspectFormation} from "./academy-formation.mjs";
import {canonical} from "./academy-transcript.mjs";
export const ENSEMBLE_SCHEMA="phimada.academy.ensemble.v1";
export const SESSION_WINDOWS=Object.freeze([60,300,900]);
const check=(ok,msg)=>{if(!ok)throw Error(msg);};
const hash=async s=>Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(s))),
  n=>n.toString(16).padStart(2,"0")).join("");
const freeze=o=>{Object.values(o).forEach(x=>{if(x&&typeof x==="object")freeze(x);});return Object.freeze(o);};

export async function prepareEnsemble(files,context,seconds){
  check(Array.isArray(files)&&files.length===2&&SESSION_WINDOWS.includes(seconds),"Choose two pinned formations and a supported duration.");
  const packets=await Promise.all(files.map(({raw,pin})=>inspectFormation(raw,pin)));
  check(packets.every(({body:b})=>b.desk===context.desk&&b.role===context.role&&b.profile===context.profile),
    "Both formations must match this desk profile.");
  check(packets[0].body.model.digest!==packets[1].body.model.digest,"Choose two distinct model digests. A different tag alone is not enough.");
  const body={scope:"review_only",authority:"none",qualification:"none",memory:"unbound",dispatches:0,
    desk:context.desk,profile:context.profile,role:context.role,seconds,
    seats:packets.map((p,i)=>({seat:i===0?"proposer":"challenger",formationSha256:p.sha256,model:p.body.model,
      curriculumSha256:p.body.curriculum.skillPackSha256,genomeSha256:p.body.genome.sha256,modules:p.body.genome.modules})),
    contextSharing:"none",modelAvailability:"not_checked",evidence:"not_inherited"};
  return freeze({schema:ENSEMBLE_SCHEMA,body,sha256:await hash(canonical([ENSEMBLE_SCHEMA,body]))});
}
function clock(c){
  return Number.isSafeInteger(c?.wall)&&c.wall>=0&&Number.isFinite(c?.mono)&&c.mono>=0;
}
export function startReview(plan,t){
  check(clock(t),"Review clock unavailable.");
  return {plan,started:{...t},last:{...t},status:"open",elapsedMs:0};
}
export function stepReview(state,t,close=false){
  if(state.status!=="open")return state;
  if(!clock(t)||t.wall<state.last.wall||t.mono<state.last.mono)return {...state,status:"clock_invalid"};
  const elapsedMs=Math.floor(Math.max(t.wall-state.started.wall,t.mono-state.started.mono));
  return {...state,last:{...t},elapsedMs,
    status:elapsedMs>=state.plan.body.seconds*1000?"expired":close?"closed":"open"};
}
export async function ensembleRecord(state){
  check(["closed","expired","clock_invalid"].includes(state.status),"Close the review before exporting.");
  const body={plan:state.plan,status:state.status,openedUnixMs:state.started.wall,
    lastObservedUnixMs:state.last.wall,elapsedMs:state.elapsedMs,
    provenance:"local_review_ui_clock_only",authority:"none",execution:"not_attempted"};
  const schema="phimada.academy.ensemble-record.v1";
  return canonical({schema,body,sha256:await hash(canonical([schema,body]))});
}
