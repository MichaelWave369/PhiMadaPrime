import {roster} from "./right-fit.mjs";

export const rosterKey="phimada.staffing.v1";
const serialize=JSON.stringify;
const empty=()=>Array.from({length:12},()=>({locked:false,pin:null}));
const valid=m=>typeof m?.digest==="string"&&typeof m.name==="string"&&m.name.length>0&&/^[a-f0-9]{64}$/.test(m.digest);
const same=(a,b)=>a?.name===b?.name&&a?.digest===b?.digest;
const stale=()=>Error("Staffing changed. Preview again before saving.");
export function readRoster(store){
  const raw=store.getItem(rosterKey);
  if(raw===null)return {revision:0,current:empty(),previous:null};
  const saved=JSON.parse(raw);
  const complete=list=>Array.isArray(list)&&list.length===12&&list.every(d=>
    typeof d?.locked==="boolean"&&(d.pin===null||valid(d.pin)));
  if(!Number.isSafeInteger(saved?.revision)||!complete(saved.current)||!complete(saved.previous))
    throw Error("Invalid saved roster. Preserve local data for review.");
  return saved;
}

export function deskDefault(store,desk){
  try{
    const pin=readRoster(store).current[Number(desk)-1]?.pin;
    return pin&&{model:pin.name,digest:pin.digest};
  }catch{return {model:"",digest:""};}
}

function rules(n){
  const general=["qwen3.5:9b","granite4.2:8b","qwen3:4b","gemma3:1b"];
  if(n===3)return ["deepseek-r1:8b",...general];
  if(n>=4&&n<=10)return ["qwen2.5-coder:14b","qwen2.5-coder:7b",...general];
  return general;
}

// Compare only pairs represented in Aptitude history. Share receipt reads across pairs.
async function reviews(models,profiles,history,invoke,store){
  const pairs=new Map(),cache=new Map(),results=empty().map(()=>[]);
  for(let i=0;i<12;i++){
    const prefix="fa12"+String(i+1).padStart(2,"0");
    const seen=models.filter(m=>history.some(h=>h.model===m.name&&h.session_id.startsWith(prefix)));
    for(const [j,a] of seen.entries())for(const b of seen.slice(j+1))
      if(a.digest!==b.digest)pairs.set(serialize([a.name,b.name]),[a,b]);
  }
  function recover(jobId){
    if(!cache.has(jobId))cache.set(jobId,invoke("dream_recover",{jobId}));
    return cache.get(jobId);
  }
  for(const pair of pairs.values()){
    const report=await roster(pair,models,n=>profiles[n-1],history,recover,store);
    for(const row of report.desks){
      const prefix="fa12"+String(row.desk).padStart(2,"0");
      if(pair.every(m=>history.some(h=>h.model===m.name&&h.session_id.startsWith(prefix))))
        results[row.desk-1].push({...row,models:report.models});
    }
  }
  return results;
}

export async function preview({store,invoke,readProfile},options={}){
  const saved=readRoster(store);
  const profiles=saved.current.map((_,i)=>readProfile(i+1));
  const inventory=await invoke("native_staffing_inventory");
  if(inventory.some(m=>!valid(m))||new Set(inventory.map(m=>m.name)).size!==inventory.length)
    throw Error("Ambiguous model inventory.");
  const models=inventory.filter(m=>m.compatible===true).map(({name,digest})=>({name,digest}));
  const aptitude=async()=>(await invoke("dream_sessions")).filter(h=>h.session_id.startsWith("fa12"));
  const history=await aptitude();
  // Remember even an absent score. A concurrent blind review can change the decision.
  const reads=new Map();
  const evidence=await reviews(models,profiles,history,invoke,{getItem(key){
    if(!reads.has(key))reads.set(key,store.getItem(key));
    return reads.get(key);
  }});
  if(serialize(history)!==serialize(await aptitude()))throw stale();
  const tags=await invoke("native_local_models");
  if([...reads].some(([key,value])=>store.getItem(key)!==value)||
    serialize(tags)!==serialize(inventory.map(({compatible,...tag})=>tag)))throw stale();
  return propose({saved,profiles,inventory,models,history,evidence},options);
}

export function propose({saved,profiles,inventory,models,history,evidence},options){
  const desks=saved.current.map((current,i)=>{
    const edit=options.edits?.[i]??{},locked=edit.locked??current.locked;
    const scores=evidence[i],order=rules(i+1);
    const winners=[...new Set(scores.flatMap(r=>r.suggestion?[r.suggestion]:[]))];
    const fallback=order.map(name=>models.find(m=>m.name===name)).find(Boolean);
    let pin=current.pin,reason=scores[0]?.reason??"No qualifying Aptitude pair";
    if(options.rollback){
      if(!saved.previous)throw stale();
      return {next:saved.previous[i],reason:"Restore previous roster"};
    }
    if(locked)reason="Locked · keep current";
    else if(edit.clear){pin=null;reason="Remove assignment";}
    else if(edit.override){
      pin=models.find(m=>same(m,edit.override));
      if(!pin)throw stale();
      reason="Manual override · "+(winners.includes(pin.name)?"Right Fit pair available":"Untested");
    }else if(winners.length===1){
      pin=models.find(m=>m.name===winners[0]);
      reason="Right Fit · qualifying Aptitude comparison";
    }else if(winners.length>1)reason="Different pair winners · review manually";
    else if(options.defaults&&fallback){
      pin=fallback;
      reason="Untested · first compatible tag in role order";
    }
    const basis=pin===current.pin?current.basis:pin?reason:null;
    return {next:{pin,locked,...(basis?{basis}:{})},reason,order};
  });
  return {saved,profiles,inventory,models,history,evidence,desks,options:structuredClone(options)};
}

// One atomic Web Storage replacement includes both the new roster and rollback.
// The caller serializes desktop writers via Web Locks.
export async function apply(env,plan,active=()=>true){
  const fresh=await preview(env,plan.options);
  if(serialize(fresh)!==serialize(plan)||serialize(readRoster(env.store))!==serialize(plan.saved)||
    plan.profiles.some((p,i)=>serialize(p)!==serialize(env.readProfile(i+1))))throw stale();
  const current=fresh.desks.map(d=>d.next);
  if(current.some(d=>d.pin&&!fresh.models.some(m=>same(m,d.pin))))
    throw Error("Missing, changed or incompatible fingerprint. Review every desk.");
  if(serialize(current)===serialize(plan.saved.current))throw Error("Roster unchanged.");
  if(!active())throw Error("Office closed.");
  env.store.setItem(rosterKey,serialize({revision:plan.saved.revision+1,current,previous:plan.saved.current}));
}
