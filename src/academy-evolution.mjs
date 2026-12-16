// Canonical proposal and review disposition. No mutation or authority transitions.
import {inspectFormation} from "./academy-formation.mjs";
import {canonical} from "./academy-transcript.mjs";
import {replayActivation} from "./academy-activation.mjs";

export const EVOLUTION_SCHEMA="phimada.academy.architecture-review.v1";
export const EVOLUTION_LIMIT=32768;
export const reviewDispositions=Object.freeze({
  retain_for_review:"Retain for independent review", defer:"Defer", reject:"Reject"
});
const need=(ok,msg)=>{if(!ok)throw Error(msg);};
const utf8=s=>new TextEncoder().encode(s);
const pin=s=>typeof s==="string"&&/^[a-f0-9]{64}$/.test(s);
const shape=(v,keys)=>v&&typeof v==="object"&&!Array.isArray(v)&&Object.keys(v).sort().join(",")===keys;
const note=s=>typeof s==="string"&&s===s.trim()&&utf8(s).length>=1&&utf8(s).length<=768&&
  !/[\u0000-\u001f\u007f]/u.test(s);
const hash=async v=>Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",utf8(canonical(v)))),
  n=>n.toString(16).padStart(2,"0")).join("");

export async function buildEvolution(sources,spec){
  need(shape(spec,"acceptance,axis,control,disposition,hypothesis,reason,stop")&&
    pin(spec.control)&&["model","modules"].includes(spec.axis)&&Object.hasOwn(reviewDispositions,spec.disposition)&&
    [spec.hypothesis,spec.acceptance,spec.stop,spec.reason].every(note),
    "Select a control, one change axis and a disposition; complete each text field (768 UTF-8 bytes max, single line).");
  const r=await replayActivation(sources);
  need(r.body.decision!=="candidate_pins_unconfirmed","Confirm both formation and model pins in M08 first.");
  const packets=await Promise.all(sources.files.map(f=>inspectFormation(f.raw,f.pin)));
  const a=packets.find(p=>p.sha256===spec.control),b=packets.find(p=>p.sha256!==spec.control);
  need(a&&b,"Control must be one of the two reviewed formations.");
  const left={model:a.body.model,orderedModules:a.body.genome.modules};
  const right=spec.axis==="model"?{model:b.body.model,orderedModules:left.orderedModules}:
    {model:left.model,orderedModules:b.body.genome.modules};
  need(canonical(left)!==canonical(right),"No change on this axis. Choose a different configuration pair or axis.");
  const proposal={sourceFormationPins:{control:a.sha256,comparison:b.sha256},
    activationPin:r.sha256,desk:r.body.desk,profile:r.body.profile,role:r.body.role,
    exercise:r.body.objective,genomeCatalogSha256:a.body.genome.sha256,axis:spec.axis,
    control:left,candidate:right,hypothesis:spec.hypothesis,acceptance:spec.acceptance,stop:spec.stop,
    restoreReference:a.sha256,
    fixedForFutureTrial:["desk_and_profile","exercise_and_curriculum","native_template_and_sampling","one_declared_change_axis"],
    requiredBeforeExecution:["independent_review","fresh_runtime_and_resource_checks","separate_scoped_human_authorization"],
    evaluation:"proposed_not_run"};
  const body={proposal,proposalSha256:await hash(["phimada.academy.architecture-proposal.v1",proposal]),
    disposition:{kind:spec.disposition,reason:spec.reason,provenance:"unsigned_local_review_entry"},
    scope:"planning_only",authority:"none",execution:"not_attempted",changesApplied:false};
  return canonical({schema:EVOLUTION_SCHEMA,body,sha256:await hash([EVOLUTION_SCHEMA,body])});
}

export async function verifyEvolution(raw,expected,sources){
  need(typeof raw==="string"&&utf8(raw).length<=EVOLUTION_LIMIT&&pin(expected),"Bounded review and external pin required.");
  const v=JSON.parse(raw),p=v?.body?.proposal;
  need(v?.schema===EVOLUTION_SCHEMA&&v.sha256===expected&&p,"Architecture review pin or shape does not match.");
  const rebuilt=await buildEvolution(sources,{axis:p.axis,control:p.sourceFormationPins?.control,
    disposition:v.body.disposition?.kind,reason:v.body.disposition?.reason,
    hypothesis:p.hypothesis,acceptance:p.acceptance,stop:p.stop});
  need(rebuilt===raw,"Recomputed architecture review differs.");
  return JSON.parse(rebuilt);
}
