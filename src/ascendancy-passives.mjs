import {COURSE_IDS,CURRICULUM} from "./academy.mjs";
import {readTranscript,transcriptKey} from "./academy-transcript.mjs";

export const PASSIVE_SCHEMA="phimada.ascendancy.passives.v1";
export const MAX_AGE_DAYS=90;
const maxAge=MAX_AGE_DAYS*86400000, quorum=2;
const rule=(id,label,course,requires=[],retired=false)=>Object.freeze({id,label,course,requires:Object.freeze(requires),retired});
export const PASSIVES=Object.freeze([
  rule("systems","Pipeline timing","systems"),
  rule("statistics","Rates and denominators","statistics"),
  rule("scheduling","Worker capacity","scheduling",["systems"]),
  rule("memory","Memory budgeting","memory",["systems"]),
  rule("verification","Evidence counting","verification",["statistics"]),
  rule("experiments","Experiment planning","experiments",["statistics","verification"]),
  rule("research-systems","Research systems pathway",null,["memory","scheduling","experiments"])
]);
export function orderPassives(nodes){
  if(!Array.isArray(nodes)||!nodes.length||nodes.length>32)throw Error("Invalid passive graph size.");
  const byId=new Map(),courses=new Set();
  for(const n of nodes){
    if(!n||typeof n.id!=="string"||!/^[a-z][a-z-]{0,39}$/.test(n.id)||byId.has(n.id)||
      typeof n.label!=="string"||!n.label||typeof n.retired!=="boolean"||!Array.isArray(n.requires)||
      n.requires.length>8||new Set(n.requires).size!==n.requires.length||
      (n.course!==null&&(!COURSE_IDS.includes(n.course)||courses.has(n.course))))throw Error("Invalid passive graph node.");
    byId.set(n.id,n);
    if(n.course!==null)courses.add(n.course);
  }
  const done=new Set(),visiting=new Set(),ordered=[];
  function visit(id){
    if(!byId.has(id))throw Error("Unknown passive prerequisite.");
    if(visiting.has(id))throw Error("Passive prerequisite cycle.");
    if(done.has(id))return;
    visiting.add(id);
    const n=byId.get(id);
    for(const dep of n.requires)visit(dep);
    visiting.delete(id);done.add(id);ordered.push(n);
  }
  for(const n of nodes)visit(n.id);
  return ordered;
}
const sameModel=(a,b)=>a?.name===b?.name&&a?.digest===b?.digest;
const sameProfile=(a,b)=>a?.name===b?.name&&a?.role===b?.role;
const fresh=(t,asOf)=>Number.isSafeInteger(t)&&t>0&&t<=asOf&&asOf-t<=maxAge;
const timestamp=e=>e.bundle?.finish?.data?.admission?.recorded_unix_ms;
const ref=({event:e,sha256},review)=>({
  exam:sha256,milestone:review?.sha256??null,arm:e.arm,result:e.result,model:{...e.model},
  courseIds:[...e.curriculum.courseIds],set:e.set,recordedAt:timestamp(e)??null
});

// Only validated local transcript input crosses this entry point. Never write or run.
export async function inspectPassives({store,desk,profile,pin,inventoryConfirmed,asOf}){
  if(!Number.isSafeInteger(asOf)||asOf<=0)throw Error("Observation time unavailable.");
  const {data,raw}=await readTranscript(store,desk);
  if(store.getItem(transcriptKey(desk))!==raw)throw Error("Transcript changed; refresh the skill tree.");
  const history=data.events;
  const corrected=new Set(history.filter(x=>x.event.kind==="correction").map(x=>x.event.target));
  const milestones=new Map(history.filter(x=>x.event.kind==="milestone"&&!corrected.has(x.sha256))
    .map(x=>[x.event.target,x]));
  const withdrawn=new Set(history.filter(x=>x.event.kind==="milestone"&&corrected.has(x.sha256)).map(x=>x.event.target));
  const all=history.filter(x=>x.event.kind==="exam"&&x.event.curriculum.version===CURRICULUM);
  const plan=history.findLast(x=>x.event.kind==="plan"&&!corrected.has(x.sha256))?.event;
  const currentModel=pin&&inventoryConfirmed;
  const resolved=new Map();
  for(const n of orderPassives(PASSIVES)){
    const related=n.course===null?[]:all.filter(x=>x.event.curriculum.courseIds.includes(n.course));
    const vetoes=n.requires.filter(id=>resolved.get(id)?.state!=="Verified");
    const here=related.filter(({event:e})=>currentModel&&sameModel(e.model,pin)&&sameProfile(e.profile,profile));
    const latest=new Map();
    // One distinct worksheet set at most; latest baseline supersedes earlier attempts in that set.
    // A corrected later attempt remains a hold until another baseline is recorded.
    for(const x of here)if(x.event.arm==="baseline")latest.set(x.event.set,x);
    const credit=[...latest.values()].filter(x=>x.event.result==="exact"&&!corrected.has(x.sha256)&&
      milestones.has(x.sha256)&&fresh(timestamp(x.event),asOf));
    const historicalApproval=related.some(x=>x.event.result==="exact"&&x.event.arm==="baseline"&&milestones.has(x.sha256));
    const invalidated=related.some(x=>corrected.has(x.sha256)||withdrawn.has(x.sha256));
    let state="Available";
    if(n.retired)state="Retired";
    else if(vetoes.length)state="Locked";
    else if(credit.length>=quorum)state="Verified";
    else if(credit.length)state="Provisionally qualified";
    else if(historicalApproval||invalidated)state="Requires requalification";
    else if(here.some(x=>!corrected.has(x.sha256))||(n.course&&plan?.curriculum.version===CURRICULUM&&plan.curriculum.courseIds.includes(n.course)))state="In training";
    resolved.set(n.id,{...n,requires:[...n.requires],state,blockedBy:vetoes,
      historyCount:related.length,credit:credit.map(x=>ref(x,milestones.get(x.sha256))),
      recent:related.slice(-6).reverse().map(x=>({...ref(x,milestones.get(x.sha256)),corrected:corrected.has(x.sha256),reviewWithdrawn:withdrawn.has(x.sha256)}))});
  }
  return {schema:PASSIVE_SCHEMA,authority:"none",classification:"ACADEMY_WORKSHEET_SCOPE_ONLY",
    asOf,desk,transcriptHead:history.at(-1)?.sha256??null,pin:pin?{name:pin.name,digest:pin.digest}:null,
    inventoryConfirmed:!!currentModel,nodes:[...resolved.values()]};
}
