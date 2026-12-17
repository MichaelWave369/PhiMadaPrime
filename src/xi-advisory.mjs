// Read-only advisory for a chosen desk in a sealed synthetic formation.
import {PLAN_KEY,readXiPlans} from "./xi-formation.mjs";
import {rosterKey,readRoster} from "./staffing.mjs";
import {PERSONNEL} from "./office-themes.mjs";
import {OPERATORS} from "./thinktank-model.mjs";
import {identity} from "./first-breath.mjs";
import {candidates,locked} from "./aptitude.mjs";
import {recommend} from "./right-fit.mjs";
import {key,readPlan} from "./academy.mjs";
import {canonical,readTranscript,transcriptKey} from "./academy-transcript.mjs";

const pin=x=>typeof x==="string"&&/^[0-9a-f]{64}$/.test(x);
const tag=x=>typeof x==="string"&&x.length>0&&x.length<=160&&x===x.trim()&&!/[\p{Cc}\p{Cf}\p{Cs}]/u.test(x);
const need=(ok,message)=>{if(!ok)throw Error(message);};
const same=(a,b)=>a&&b&&a.name===b.name&&a.digest===b.digest;
const rawEqual=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const changed="Formation, profile, roster, or evidence changed. Read again.";

export function advisoryPlans(plans){
  return plans.filter(x=>x.plan.body.participants.some(p=>p.id.startsWith("desk:")));
}
export function advisorySlots(plan){
  return plan.body.participants.filter(p=>p.id.startsWith("desk:"))
    .map(({id})=>plan.body.roster.participants.find(p=>p.id===id));
}
export function advisoryInventory(inventory){
  need(Array.isArray(inventory)&&inventory.length<=1024&&inventory.every(r=>r&&tag(r.name)&&pin(r.digest))&&
    new Set(inventory.map(m=>m.name)).size===inventory.length,"Local tags unavailable or ambiguous.");
  return inventory.map(({name,digest})=>({name,digest})).sort((a,b)=>a.name<b.name?-1:a.name>b.name?1:0);
}
function aptitudeSlice(history,desk,models){
  need(Array.isArray(history)&&history.length<=64&&history.every(h=>h&&typeof h.session_id==="string"),
    "Aptitude history unavailable or malformed.");
  const selected=history.filter(x=>x.session_id.startsWith("fa12"+String(desk).padStart(2,"0"))&&models.some(m=>m.name===x.model));
  // Keep shared session IDs in scope so the inherited uniqueness check cannot miss collisions.
  return history.filter(x=>selected.some(s=>s.session_id===x.session_id));
}
async function academyEvidence(store,desk,profile,models,set){
  const config=readPlan(store,desk).current;
  const {data:{events}}=await readTranscript(store,desk);
  const epoch=events.findLastIndex(x=>x.event.kind==="profile");
  const head=events.at(-1)?.sha256??null;
  if(epoch<0||events[epoch].event.profileDigest!==profile)return {status:head?"prior_profile":"no_transcript",head,set,config,models:[]};
  const current=events.slice(epoch),withdrawn=new Set(current.filter(r=>r.event.kind==="correction").map(r=>r.event.target));
  const plan=current.findLast(r=>r.event.kind==="plan");
  if(!plan||withdrawn.has(plan.sha256)||canonical(plan.event.curriculum.config)!==canonical(config))
    return {status:"curriculum_unconfirmed",head,set,config,models:[]};
  return {status:"current_exercise_only",head,set,config,models:models.map(model=>{
    const results=current.filter(r=>r.event.kind==="exam"&&same(r.event.model,model)&&r.event.set===set&&
      canonical(r.event.curriculum.config)===canonical(config)).map(r=>({sha256:r.sha256,arm:r.event.arm,
        result:r.event.result,withdrawn:withdrawn.has(r.sha256)}));
    const active=results.filter(r=>r.arm==="baseline"&&!r.withdrawn);
    return {model,results,state:active.some(x=>x.result!=="exact")?"baseline_inconsistent_or_incomplete":
      active.length?"retained_baseline_exact":"no_active_baseline_exact"};
  })};
}

export async function reviewXiAdvisory({store,invoke,fixture,plansRaw,formationPin,slotId,challenger,set,active=()=>true}){
  const reads=new Map();
  const observed={getItem(k){if(!reads.has(k))reads.set(k,store.getItem(k));return reads.get(k);}};
  need(Number.isInteger(set)&&set>=1&&set<=9,"Choose an Academy exercise set.");
  need(active()&&observed.getItem(PLAN_KEY)===plansRaw,changed);
  const chain=await readXiPlans(plansRaw,fixture);
  const plan=advisoryPlans(chain).find(x=>x.plan.sha256===formationPin)?.plan;
  need(plan,"Choose a sealed synthetic formation with a selected desk.");
  const slot=advisorySlots(plan).find(s=>s.id===slotId);
  need(slot?.model,"The selected desk has no pinned model in this formation.");
  const desk=Number(slot.id.slice(5)),saved=readRoster(observed),entry=saved.current[desk-1];
  const raw=observed.getItem(PERSONNEL[desk-1].profileKey);
  const p=raw===null?{name:"Agent "+slot.id.slice(5),role:"brainc"}:JSON.parse(raw);
  need(typeof p?.name==="string"&&p.name.trim().length>0&&p.name.length<=24&&!/[\p{Cc}\p{Cf}\p{Cs}]/u.test(p.name)&&
    OPERATORS.some(x=>x.id===p.role),"Invalid current desk profile.");
  const worker={name:p.name.trim(),role:p.role},profile=await identity(desk,worker);
  need(profile===slot.profile_revision&&saved.revision===plan.body.roster.revision&&same(entry.pin,slot.model)&&entry.locked===slot.locked,changed);
  const models=[slot.model,{name:challenger?.name,digest:challenger?.digest}];
  need(tag(models[1].name)&&pin(models[1].digest)&&models[0].name!==models[1].name&&models[0].digest!==models[1].digest,
    "Choose a distinct exact model tag and digest.");
  const tags=advisoryInventory(await invoke("native_local_models"));
  need(active()&&models.every(m=>tags.some(i=>same(m,i))),"Selected model tags are missing or their digests changed.");
  const slice=async()=>aptitudeSlice(await invoke("dream_sessions"),desk,models);
  const history=await slice();
  let aptitude={state:"missing_aptitude_pair",scores:[],suggestion:null};
  if(models.every(m=>history.some(h=>h.model===m.name&&h.session_id.startsWith("fa12"+String(desk).padStart(2,"0"))))){
    try {
      const pair=await candidates(desk,worker,models,history,jobId=>{
        need(active()&&typeof jobId==="string"&&/^[0-9a-f-]{36}$/.test(jobId),"Invalid or inactive receipt lookup.");
        return invoke("dream_recover",{jobId});
      });
      const scores=locked(pair,observed);
      if(!scores)aptitude={...aptitude,state:"blind_scoring_required"};
      else {
        const r=recommend(scores);
        aptitude={state:r.suggestion?"manual_review_candidate":"right_fit_hold",reason:r.reason,
          scores:scores.map(s=>({name:s.model,digest:s.digest,finish:s.finish,points:s.points})),
          suggestion:models.find(m=>m.name===r.suggestion)??null};
      }
    }catch{aptitude={...aptitude,state:"aptitude_evidence_unconfirmed"};}
  }
  let academy;
  try{academy=await academyEvidence(observed,desk,profile,models,set);}
  catch{academy={status:"academy_evidence_unconfirmed",head:null,set,models:[]};}
  need(active(),changed);
  const latest=await slice();
  need(active(),changed);
  const currentTags=advisoryInventory(await invoke("native_local_models"));
  need(active()&&rawEqual(latest,history)&&models.every(m=>currentTags.some(i=>same(m,i)))&&
    [...reads].every(([k,v])=>store.getItem(k)===v),changed);
  return {schema:"phimada.xi-right-fit-advisory.v1",authority:"none",dispatch:"not_attempted",
    classification:"SYNTHETIC_FORMATION_PRIVATE_LOCAL_EVIDENCE",formation_sha256:plan.sha256,
    source:plan.body.source,desk,profile,models,aptitude,academy};
}
