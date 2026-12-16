// Advisory comparison only. No scheduler, context, authorization or storage writes.
import {canonical,parseTranscript,validateTranscript} from "./academy-transcript.mjs";
import {inspectFormation} from "./academy-formation.mjs";
import {identity} from "./first-breath.mjs";

export const ACTIVATION_SCHEMA="phimada.academy.activation-review.v1";
const need=(ok,msg)=>{if(!ok)throw Error(msg);};
const pin=s=>typeof s==="string"&&/^[a-f0-9]{64}$/.test(s);
const hash=async raw=>Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(raw))),
  n=>n.toString(16).padStart(2,"0")).join("");

export async function reviewActivation({files,desk,worker,config,set,transcriptRaw,inventory}){
  need(Array.isArray(files)&&files.length===2&&Number.isInteger(set)&&set>=1&&set<=9,
    "Choose two pinned formations and an Academy exercise set.");
  const packets=await Promise.all(files.map(({raw,pin})=>inspectFormation(raw,pin)));
  packets.sort((a,b)=>a.sha256<b.sha256?-1:a.sha256>b.sha256?1:0);
  const profile=await identity(desk,worker);
  need(packets.every(({body:b})=>b.desk===desk&&b.profile===profile&&b.role===worker.role&&
    canonical(b.curriculum.config)===canonical(config)), "Both formations must match the selected desk, profile and curriculum.");
  need(packets[0].body.model.digest!==packets[1].body.model.digest,"Two different model digests are required.");
  need(Array.isArray(inventory)&&inventory.length<=1024&&inventory.every(r=>r&&
    typeof r.name==="string"&&r.name.length>0&&r.name.length<=256&&pin(r.digest)),
    "Model inventory unavailable, invalid or over the comparison limit.");
  need(typeof transcriptRaw==="string","No retained Academy transcript for this desk.");
  const {events}=await validateTranscript(parseTranscript(transcriptRaw),desk);
  const head=events.at(-1)?.sha256??null;
  const epoch=events.findLastIndex(r=>r.event.kind==="profile");
  need(epoch>=0&&events[epoch].event.profileDigest===profile,"Current desk profile is not established by this transcript.");
  const current=events.slice(epoch);
  const corrected=new Set(current.filter(r=>r.event.kind==="correction").map(r=>r.event.target));
  const candidates=packets.map(({body:b,sha256})=>{
    const anchors=inventory.filter(r=>r.name===b.model.name);
    const modelStatus=anchors.length===0?"not_listed":anchors.length!==1?"ambiguous_tag":
      anchors[0].digest!==b.model.digest?"digest_changed":"advertised_match";
    const anchorStatus=b.evidence.transcriptHead&&current.some(r=>r.sha256===b.evidence.transcriptHead)
      ?"same_profile_epoch":"missing_or_prior_epoch";
    const evidence=current.filter(({event:e})=>e.kind==="exam"&&e.set===set&&
      e.model.digest===b.model.digest&&e.model.name===b.model.name&&
      canonical(e.curriculum.config)===canonical(config))
      .map(({event,sha256})=>({sha256,arm:event.arm,result:event.result,withdrawn:corrected.has(sha256)}));
    const baseline=evidence.filter(e=>e.arm==="baseline"&&!e.withdrawn);
    const result=baseline.some(e=>e.result!=="exact")?"baseline_inconsistent_or_incomplete":
      baseline.length?"retained_baseline_exact":"no_active_baseline_exact";
    return {formationSha256:sha256,model:{name:b.model.name,digest:b.model.digest},modelStatus,observedDigests:anchors.map(r=>r.digest).sort(),anchorStatus,result,evidence};
  });
  const eligible=candidates.filter(c=>c.result==="retained_baseline_exact");
  const decision=candidates.some(c=>c.modelStatus!=="advertised_match"||c.anchorStatus!=="same_profile_epoch")
    ?"candidate_pins_unconfirmed":eligible.length===2?"no_preference_equal_gate":eligible.length===1
      ?"one_candidate_for_manual_review":"insufficient_baseline_evidence";
  const body={desk,profile,role:worker.role,objective:{kind:"academy_baseline_exercise",config,set},
    candidates,transcript:{head,fileSha256:await hash(transcriptRaw)},
    decision,recommendation:decision==="one_candidate_for_manual_review"?eligible[0].formationSha256:null,
    scope:"historical_exact_exercise_only",inventory:"provider_advertised_not_weight_attestation",
    excluded:"guided_results_notes_milestones_and_external_references_cannot_qualify",
    genomeEffects:"not_tested",authority:"none",activation:"not_attempted"};
  return canonical({schema:ACTIVATION_SCHEMA,body,sha256:await hash(canonical([ACTIVATION_SCHEMA,body]))});
}

// Offline reconstruction uses recorded observations, never a live identity claim.
export async function replayActivation({files,transcriptRaw,reviewRaw,reviewPin,workerName}){
  need(typeof reviewRaw==="string"&&reviewRaw.length<=262144&&pin(reviewPin),"Bounded review and external pin required.");
  const r=JSON.parse(reviewRaw);
  need(r?.sha256===reviewPin&&r.schema===ACTIVATION_SCHEMA&&r.body?.candidates?.length===2,
    "Review record pin or shape does not match.");
  const c=r.body.candidates;
  need(c.every(x=>typeof x?.model?.name==="string"&&Array.isArray(x.observedDigests)&&
    x.observedDigests.length<=1024),"Invalid recorded inventory.");
  const inventory=[...new Map(c.map(x=>[x.model.name,x.observedDigests])).entries()]
    .flatMap(([name,ds])=>ds.map(digest=>({name,digest})));
  const replay=await reviewActivation({files,desk:r.body.desk,worker:{name:workerName,role:r.body.role},
    config:r.body.objective.config,set:r.body.objective.set,transcriptRaw,inventory});
  need(replay===reviewRaw,"Recomputed activation review differs.");
  return JSON.parse(replay);
}
