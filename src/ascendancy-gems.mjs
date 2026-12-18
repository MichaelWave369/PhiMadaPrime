// Declarative catalog only: no callables, commands, dynamic imports or authority grants.
const entry=(id,name,input,output,dependencies,resources,permission)=>Object.freeze({
  id,name,input,output,dependencies:Object.freeze(dependencies),resources:Object.freeze(resources),permission
});
export const ACTIVE_GEMS=Object.freeze([
  entry("theorem-outline","Theorem outline","math.brief.v1","proof.outline.v1",["model:text"],{steps:1},"separate inference approval"),
  entry("simulation-plan","Numerical simulation plan","simulation.brief.v1","simulation.plan.v1",["model:text"],{steps:1},"separate inference approval"),
  entry("review-plan","Evidence review plan","evidence.brief.v1","review.plan.v1",["model:text"],{steps:1},"separate inference approval")
]);
const support=(id,name,accepts,input,output,phase,slot,permission)=>Object.freeze({
  ...entry(id,name,input,output,[],{steps:1},permission),accepts:Object.freeze(accepts),phase,slot
});
export const SUPPORT_GEMS=Object.freeze([
  support("schema-check","Structured output check",["theorem-outline","simulation-plan","review-plan"],"same-as-active-output","same-as-active-output",1,"validator","no inherent permission"),
  support("bounds-check","Simulation bounds check",["simulation-plan"],"simulation.plan.v1","simulation.plan.v1",1,"validator","no inherent permission"),
  support("independent-review","Independent review",["theorem-outline","simulation-plan","review-plan"],"same-as-active-output","same-as-active-output",2,"reviewer","separately authorized independent reviewer"),
  support("replay-record","Replay record",["theorem-outline","simulation-plan","review-plan"],"same-as-active-output","review.record.v1",3,"receipt","separate storage approval where required")
]);
const find=(xs,id)=>xs.find(g=>g.id===id);
export function previewGems(activeId,supportIds,stepLimit=4){
  if(!Number.isInteger(stepLimit)||stepLimit<1||stepLimit>4)throw Error("Choose a preview budget of one to four stages.");
  const active=find(ACTIVE_GEMS,activeId);
  if(!active)throw Error("Unknown active gem.");
  if(!Array.isArray(supportIds)||supportIds.length>3||new Set(supportIds).size!==supportIds.length)throw Error("Choose at most three distinct support gems.");
  const supports=supportIds.map(id=>find(SUPPORT_GEMS,id));
  if(supports.some(g=>!g||!g.accepts.includes(active.id)))throw Error("Unsupported active/support pairing.");
  if(new Set(supports.map(g=>g.slot)).size!==supports.length)throw Error("Two supports claim the same stage.");
  if(supports.some(g=>g.slot==="reviewer")&&!supports.some(g=>g.slot==="validator"))throw Error("Independent review needs a validator stage first.");
  const ordered=[active,...supports.sort((a,b)=>a.phase-b.phase)];
  if(ordered.reduce((n,g)=>n+g.resources.steps,0)>stepLimit)throw Error("Composition exceeds the preview stage budget.");
  let current=active.output;
  const stages=ordered.map((g,i)=>{
    const input=g.input==="same-as-active-output"?active.output:g.input;
    const output=g.output==="same-as-active-output"?active.output:g.output;
    if(i&&input!==current)throw Error("Stage input does not match its predecessor.");
    current=output;
    return {id:g.id,name:g.name,input,output,permission:g.permission,dependencies:[...g.dependencies]};
  });
  return {schema:"phimada.ascendancy.composition.v1",classification:"INERT_PREVIEW",authority:"none",input:active.input,output:current,stages,stepLimit,estimatedMemory:null};
}
