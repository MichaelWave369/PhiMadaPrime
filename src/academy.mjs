import {identity} from "./first-breath.mjs";
import {sourceReply,jobs} from "./mission.mjs";
import {metrics} from "./model-routing.mjs";

// Small, inspectable teaching modules. Only selected lessons enter a request.
export const courses=[
  {name:"Systems",school:"Engineering",terms:["latency","serial","pipeline","speedup","kernel"],
    method:"Draw a timeline. Add serial durations and account separately for parallel work.",
    example:"Two serial stages taking 3 and 6 ms finish in 9 ms.",
    lab:(n,k)=>["A request crosses "+k+" serial stages of "+n+" ms each, then spends 7 ms in transit. Total ms?",n*k+7]},
  {name:"Statistics",school:"College",terms:["rate","sample","percentage","probability","statistics"],
    method:"Identify the denominator and units. Divide the part by the whole before converting to percent.",
    example:"15 successful runs in 20 attempts gives 75 percent.",
    lab:(n,k)=>["Of "+100*k+" trials, "+n*k+" were rejected. What integer percentage were accepted?",100-n]},
  {name:"Scheduling",school:"Technical school",terms:["queue","batch","worker","threads","schedule","gpu"],
    method:"For equal independent jobs, divide by parallel capacity and round partial waves up.",
    example:"Seven jobs on three workers need three waves.",
    lab:(n,k)=>["A batch has "+(n*k-1)+" equal jobs. Each wave handles at most "+k+". Minimum waves?",n]},
  {name:"Memory",school:"Technical school",terms:["memory","cache","ram","vram","bytes","buffer"],
    method:"Convert to common binary units, subtract reserves and round the count of complete blocks down.",
    example:"2 GiB with 512 MiB reserved holds six complete 256 MiB buffers.",
    lab:(n,k)=>["From "+n+" GiB reserve "+(k*128)+" MiB. How many whole 256 MiB blocks remain?",Math.floor((1024*n-k*128)/256)]},
  {name:"Experiments",school:"Research",terms:["benchmark","experiment","repetition","control","baseline","research"],
    method:"Count combinations across independent factors. Include the baseline and separate warmups from measured trials.",
    example:"Two models at three sizes with four repeats yield 24 measurements.",
    lab:(n,k)=>["For "+n+" settings plus one baseline, run "+k+" measured repeats and two warmups each. Count only measured runs.",(n+1)*k]},
  {name:"Verification",school:"Research",terms:["verify","audit","test","evidence","duplicate","retry"],
    method:"Track unique events by stable ID. Distinguish retries from new events and reconcile the counts.",
    example:"Five original events plus two retries of existing IDs still count as five.",
    lab:(n,k)=>["A log has "+(n*2+k)+" rows, including "+k+" retries and "+n+" invalid rows. The groups are disjoint. Other rows are unique and valid. Count them.",n]}
];
export const CURRICULUM="academy-v1";
export const COURSE_IDS=Object.freeze(["systems","statistics","scheduling","memory","experiments","verification"]);
export const stages=[
  ["Foundation","Study a worked example for each method."],
  ["Apprentice","Apply each method without a worked example."],
  ["Specialist","Use short subject cues and check units independently."],
  ["Research","Test assumptions and look for a counterexample before answering."]
];
const core=[0,4,1,2,2,2,5,3,3,0,5,5];
const validDesk=n=>Number.isInteger(n)&&n>=1&&n<=jobs.length;
const index=(x,list)=>Number.isInteger(x)&&x>=0&&x<list.length;
export const defaults=desk=>({stage:0,modules:[core[desk-1]]});
function validate(v){
  if(!index(v?.stage,stages)||!Array.isArray(v.modules)||v.modules.length<1||v.modules.length>2||
    new Set(v.modules).size!==v.modules.length||!v.modules.every(i=>index(i,courses)))
    throw Error("Choose one or two different courses and a learning stage.");
  return {stage:v.stage,modules:[...v.modules]};
}
export function suggest(text,desk){
  const words=new Set(text.toLowerCase().match(/[a-z]+/g));
  const ranked=courses.map((c,i)=>({i,hits:c.terms.filter(t=>words.has(t))}))
    .filter(r=>r.hits.length).sort((a,b)=>b.hits.length-a.hits.length||a.i-b.i).slice(0,2);
  return ranked.length?ranked:[{i:core[desk-1],hits:[]}];
}
export function lesson(config){
  const {modules,stage}=validate(config);
  return ["Study mode · "+stages[stage][0]+". "+stages[stage][1],...modules.map(i=>{
    const c=courses[i];
    return c.name+" · "+(stage<2?c.method:"Check "+c.terms.slice(0,3).join(", ")+".")+
      (stage===0?" Example: "+c.example:"");
  })].join("\n");
}
export function key(desk){
  if(!validDesk(desk))throw Error("Unknown desk.");
  return "phimada.academy.v1."+desk;
}
export function readPlan(store,desk){
  const raw=store.getItem(key(desk));
  if(raw===null)return {raw,current:defaults(desk),previous:null};
  const data=JSON.parse(raw);
  return {raw,current:validate(data.current),previous:validate(data.previous)};
}
export function savePlan(store,desk,raw,config){
  const old=readPlan(store,desk),current=validate(config);
  if(raw!==old.raw)throw Error("Plan changed. Reopen this desk.");
  if(JSON.stringify(current)===JSON.stringify(old.current)&&raw!==null)throw Error("Plan unchanged.");
  const next=JSON.stringify({current,previous:old.current});
  store.setItem(key(desk),next);
  return readPlan(store,desk);
}

// Keep the same task and decoding controls across the two arms.
// The session prefix filters recovery to this desk's academy requests.
export function practiceItems(config,set){
  const {stage,modules}=validate(config);
  if(!Number.isInteger(set)||set<1||set>9)throw Error("Unknown practice set.");
  return modules.map((m,i)=>courses[m].lab(9+stage*13+set*2+i,3+stage+set%3));
}
export async function exercise(desk,worker,config,set){
  const {stage,modules}=validate(config);
  if(!validDesk(desk)||!Number.isInteger(set)||set<1||set>9)throw Error("Unknown practice set.");
  const profile=await identity(desk,worker);
  const items=practiceItems(config,set);
  const code="ac"+String(desk).padStart(2,"0")+stage+modules[0]+(modules[1]??"f")+set;
  const idea=["Academy v1 · desk "+desk+" · "+profile+" · set "+set,
    ...items.map(([q],i)=>(i+1)+". "+q),
    "Respond only with the integer answer to each question in order, separated by one space. No units or explanation."].join("\n");
  return {code,idea,role:worker.role,answer:items.map(x=>x[1]).join(" "),instructions:lesson(config)};
}
export function evaluate(lab,row,bundle){
  const req=bundle?.start?.data?.request,p=bundle?.finish?.data?.proposal,s=req?.settings;
  const session=row.session_id;
  const text=sourceReply({jobId:row.job_id,digest:bundle?.finish?.sha256},{id:session,role:lab.role,brief:lab.idea},bundle).trim();
  if(!session.startsWith(lab.code+(s?.instructions?"-a":"-b"))||row.outcome!=="succeeded"||!s||s.conversation!==true||
    !Array.isArray(s.prior)||s.prior.length||!["",lab.instructions].includes(s.instructions)||
    s.context!==8192||s.temperature_tenths!==0||req.output_tokens!==2048||req.mode!=="automatic"||
    req.model!==row.model||p.model!==row.model||!row.model||!(/^[a-f0-9]{64}$/).test(s.digest)||
    p.observed_model_digest!==s.digest||p.classification!=="OLLAMA_RESPONSE_UNVERIFIED_PROPOSAL"||
    p.requested_tokens!==2048||p.runtime?.provider!=="ollama_loopback"||
    p.runtime.mode!=="automatic"||p.runtime.requested_context_tokens!==8192)
    throw Error("Different model, prompt or controls.");
  return {arm:s.instructions?"guided":"baseline",model:row.model,digest:s.digest,exact:text===lab.answer,
    job:row.job_id,finish:bundle.finish.sha256,stats:metrics(p.runtime,{model:row.model,digest:s.digest})};
}
export async function compare(lab,history,recover){
  const groups=new Map(),seen=new Set();
  let excluded=0;
  for(const row of history.filter(h=>h.session_id.startsWith(lab.code+"-"))){
    try{
      if(history.filter(h=>h.session_id===row.session_id).length!==1)throw Error();
      const r=evaluate(lab,row,await recover(row.job_id));
      if(seen.has(r.finish)||seen.has(r.job))throw Error();
      seen.add(r.finish);seen.add(r.job);
      const id=JSON.stringify([r.model,r.digest]);
      if(!groups.has(id))groups.set(id,{model:r.model,digest:r.digest,baseline:[],guided:[]});
      groups.get(id)[r.arm].push(r);
    }catch{excluded++;}
  }
  return {groups:[...groups.values()],excluded};
}

// Use at most one result per arm and practice set for the stage suggestion.
// A repeat replaces the prior sample, so drilling one item cannot fill the gate.
export function progression(sets,stage){
  const byModel=new Map();
  for(const {number,groups} of sets){
    for(const g of groups){
      const id=JSON.stringify([g.model,g.digest]);
      if(!byModel.has(id))byModel.set(id,{model:g.model,digest:g.digest,paired:new Map()});
      if(g.baseline.length&&g.guided.length)
        byModel.get(id).paired.set(number,[g.baseline[0].exact,g.guided[0].exact]);
    }
  }
  return [...byModel.values()].map(({model,digest,paired})=>{
    const samples=[...paired.values()];
    const baseline=samples.filter(([b])=>b).length,guided=samples.filter(([,g])=>g).length;
    const ready=samples.length>=3&&guided===samples.length&&baseline>=2;
    return {model,digest,baseline,guided,total:samples.length,
      next:ready&&stage<stages.length-1?stage+1:null,
      advice:samples.length<3?"Try three different paired sets.":!ready?"Practice missed items before reducing guidance.":
        stage===stages.length-1?"Review a new task outside these exercises.":"Try "+stages[stage+1][0]+" on a new set."};
  });
}
