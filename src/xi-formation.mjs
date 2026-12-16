// XI03 correspondence plans are snapshots, not jobs, connections, or grants.
import {identity} from "./first-breath.mjs";
import {OPERATORS} from "./thinktank-model.mjs";
import {reviewPinnedAddressing} from "./xi-addressing.mjs";

export const PLAN_KEY="phimada.xi-formation-history.v1";
export const PLAN_SCHEMA="phimada.xi-formation.v1";
export const modes=Object.freeze({
  observer:"Observer only",individual:"Individual",team:"Selected team",executive:"Executive",full:"Full office"
});
const offices=[
  ["mikey","Mikey","Human review","manual_only"],
  ["relay","Relay","Right Hand","not_connected"],
  ["ori","Ori","Research & Review","not_connected"],
  ["astra","Astra","Engineering","not_connected"]
];
const fixed=offices.map(([id,name,role,availability])=>({id:"office:"+id,kind:"office",name,role,
  profile_revision:null,model:null,locked:null,availability}));
const states=["unassigned","inventory_unavailable","tag_missing","digest_changed","observed_match_not_admitted"];
const need=(ok,msg)=>{if(!ok)throw Error(msg);};
const exact=(x,k)=>x&&typeof x==="object"&&!Array.isArray(x)&&Object.keys(x).sort().join(",")===k;
const pin=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x);
const utf8=s=>new TextEncoder().encode(s);
const str=(s,max)=>typeof s==="string"&&s===s.trim()&&s.length>0&&s.length<=max&&
  utf8(s).length<=max&&!/[\p{Cc}\p{Cf}]/u.test(s);
const role=x=>OPERATORS.some(r=>r.id===x);
const spec=x=>exact(x,"digest,name")&&pin(x.digest)&&str(x.name,160);
const hash=async x=>[...new Uint8Array(await crypto.subtle.digest("SHA-256",utf8(JSON.stringify(x))))].map(v=>v.toString(16).padStart(2,"0")).join("");
const deskId=i=>"desk:"+String(i+1).padStart(2,"0");

export async function snapshotXiRoster(profiles,roster,observed){
  need(Array.isArray(profiles)&&profiles.length===12&&Number.isSafeInteger(roster?.revision)&&roster.revision>=0&&
    Array.isArray(roster.current)&&roster.current.length===12,"Incomplete saved roster.");
  need(observed===null||(Array.isArray(observed)&&observed.length<=1024&&
    observed.every(r=>r&&str(r.name,160)&&pin(r.digest))&&
    new Set(observed.map(r=>r.name)).size===observed.length),"Ambiguous or invalid staffing inventory.");
  const desks=await Promise.all(profiles.map(async(p,i)=>{
    need(exact(p,"name,role")&&str(p.name,96)&&p.name.length<=24&&role(p.role),"Invalid saved desk profile.");
    const d=roster.current[i],model=d?.pin;
    need(typeof d?.locked==="boolean"&&(model===null||(model&&str(model.name,160)&&pin(model.digest))),"Invalid saved model pin.");
    const current=model&&observed?.find(m=>m.name===model.name);
    const availability=model===null?"unassigned":observed===null?"inventory_unavailable":!current?"tag_missing":
      current.digest!==model.digest?"digest_changed":"observed_match_not_admitted";
    return {id:deskId(i),kind:"desk",name:p.name,role:p.role,profile_revision:await identity(i+1,p),
      model:model&&{name:model.name,digest:model.digest},locked:d.locked,availability};
  }));
  return {revision:roster.revision,participants:[...desks,...fixed.map(r=>({...r}))]};
}

async function checkRoster(r){
  need(exact(r,"participants,revision")&&Number.isSafeInteger(r.revision)&&r.revision>=0&&
    Array.isArray(r.participants)&&r.participants.length===16,"Invalid formation roster.");
  for(const [i,p] of r.participants.entries()){
    if(i>=12){
      need(JSON.stringify(p)===JSON.stringify(fixed[i-12]),"Invalid office status or identity.");
    }else{
      need(exact(p,"availability,id,kind,locked,model,name,profile_revision,role")&&p.id===deskId(i)&&p.kind==="desk"&&
        str(p.name,96)&&p.name.length<=24&&role(p.role)&&typeof p.locked==="boolean"&&
        p.profile_revision===await identity(i+1,{name:p.name,role:p.role})&&states.includes(p.availability)&&
        (p.availability==="unassigned"?p.model===null:spec(p.model)),"Invalid desk snapshot.");
    }
  }
}
async function project(review,roster,request){
  await checkRoster(roster);
  const {mode,row,ids}=request;
  need(Object.hasOwn(modes,mode)&&Array.isArray(ids)&&ids.length<=16&&new Set(ids).size===ids.length&&
    ids.every(id=>roster.participants.some(p=>p.id===id)),"Invalid or duplicate participant selection.");
  const m=review.body.results.find(r=>r.row===row);
  need(m?.status==="address_matched"&&pin(m.sha256),"Choose an exact matched synthetic source row.");
  need((mode==="observer"||mode==="full")?ids.length===0:mode==="individual"?ids.length===1:
    mode==="team"?ids.length>=2:ids.length>=1&&ids.every(id=>id.startsWith("office:")),
    "Selection does not match the chosen formation mode.");
  const chosen=mode==="full"?roster.participants:mode==="observer"?[]:ids.map(id=>roster.participants.find(p=>p.id===id));
  if(mode==="individual")need(["manual_only","observed_match_not_admitted"].includes(chosen[0].availability),
    "Individual mode needs one available manual or metadata-matched participant.");
  const body={classification:"SYNTHETIC_ONLY",authority:"none",dispatch:"not_attempted",
    source:{review_sha256:review.sha256,row:m.row,source_id:m.source_id,sha256:m.sha256},
    roster,roster_sha256:await hash(roster),mode,requested_ids:[...ids],
    selection_basis:mode==="full"?"all_configured_participants":mode==="observer"?"no_participants":"explicit_operator_selection",
    participants:chosen.map(x=>({id:x.id,availability:x.availability,disposition:"not_contacted"}))};
  return {schema:PLAN_SCHEMA,body,sha256:await hash([PLAN_SCHEMA,body])};
}
export async function buildXiFormation(fixtureRaw,roster,request){
  return project(await reviewPinnedAddressing(fixtureRaw),roster,request);
}
export async function readXiPlans(raw,fixtureRaw){
  if(raw===null)return [];
  need(typeof raw==="string"&&raw.length<=196608&&utf8(raw).length<=196608,"Saved formation history exceeds its limit.");
  const rows=JSON.parse(raw),review=await reviewPinnedAddressing(fixtureRaw);
  need(Array.isArray(rows)&&rows.length>0&&rows.length<=16&&JSON.stringify(rows)===raw,"Invalid saved formation history.");
  let prior=null;const seen=new Set();
  for(const row of rows){
    need(exact(row,"plan,prior,sha256")&&row.prior===prior,"Broken formation history chain.");
    const b=row.plan?.body;
    const plan=await project(review,b?.roster,{mode:b?.mode,row:b?.source?.row,ids:b?.requested_ids});
    need(JSON.stringify(plan)===JSON.stringify(row.plan)&&!seen.has(plan.sha256)&&
      row.sha256===await hash([PLAN_KEY,prior,plan.sha256]),"Saved formation could not be independently reconstructed.");
    prior=row.sha256;seen.add(plan.sha256);
  }
  return rows;
}
export async function appendXiPlan({store,expected,plan,fresh,fixtureRaw,active}){
  need(store.getItem(PLAN_KEY)===expected&&plan.sha256===fresh.sha256&&JSON.stringify(plan)===JSON.stringify(fresh),
    "Roster, source, or saved history changed. Preview again.");
  const chain=await readXiPlans(expected,fixtureRaw);
  const b=plan.body,rebuild=await buildXiFormation(fixtureRaw,b.roster,{mode:b.mode,row:b.source.row,ids:b.requested_ids});
  need(JSON.stringify(plan)===JSON.stringify(rebuild),"Formation plan differs from its canonical review.");
  need(chain.length<16&&!chain.some(r=>r.plan.sha256===plan.sha256),"Duplicate formation or history capacity reached.");
  const prior=chain.at(-1)?.sha256??null;
  const row={prior,plan,sha256:await hash([PLAN_KEY,prior,plan.sha256])};
  const raw=JSON.stringify([...chain,row]);
  need(utf8(raw).length<=196608&&active()&&store.getItem(PLAN_KEY)===expected,"Office closed or formation history changed.");
  store.setItem(PLAN_KEY,raw);
  return row;
}
