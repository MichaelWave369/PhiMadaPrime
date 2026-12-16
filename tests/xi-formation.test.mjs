import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {buildXiFormation,appendXiPlan,PLAN_KEY,readXiPlans,snapshotXiRoster} from "../src/xi-formation.mjs";

const raw=readFileSync(new URL("../src/fixtures/xi-addressing-v1.json",import.meta.url),"utf8");
const model={name:"fixture:local",digest:"c".repeat(64)};
const profiles=Array.from({length:12},(_,i)=>({name:"Agent "+(i+1),role:"brainc"}));
const roster={revision:3,current:profiles.map((_,i)=>({pin:i<2?model:null,locked:false}))};
const observed=[model];
const make=async (mode,ids=[],row=1)=>buildXiFormation(raw,await snapshotXiRoster(profiles,roster,observed),{mode,ids,row});
test("XI03 modes preserve exact distinct participants, even when desks share a model",async()=>{
  assert.equal((await make("observer")).body.participants.length,0);
  assert.equal((await make("individual",["office:mikey"])).body.participants[0].availability,"manual_only");
  assert.equal((await make("individual",["desk:01"])).body.participants[0].availability,"observed_match_not_admitted");
  const team=await make("team",["desk:02","desk:01","office:relay"]);
  assert.deepEqual(team.body.participants.map(x=>x.id),["desk:02","desk:01","office:relay"]);
  assert.equal(team.body.participants[2].availability,"not_connected");
  assert.equal(team.body.roster.participants[1].model.digest,model.digest);
  assert.notEqual(team.body.roster.participants[0].profile_revision,team.body.roster.participants[1].profile_revision);
  assert.equal((await make("executive",["office:astra"])).body.participants[0].availability,"not_connected");
  const full=await make("full");
  assert.equal(full.body.participants.length,16);
  assert.equal(full.body.participants.filter(p=>p.availability==="unassigned").length,10);
  assert(full.body.participants.every(p=>p.disposition==="not_contacted"));
  assert.equal(full.body.authority,"none");
});
test("XI03 denies invalid cardinality, substitution, held messages and altered fixture bytes",async()=>{
  for(const [mode,ids] of [["observer",["desk:01"]],["individual",[]],["individual",["office:relay"]],
    ["team",["desk:01"]],["team",["desk:01","desk:01"]],["executive",["desk:01"]],["full",["desk:01"]],["team",["desk:01","desk:13"]]])
    await assert.rejects(make(mode,ids));
  await assert.rejects(make("observer",[],4),/matched synthetic/);
  await assert.rejects(make("observer",[],2),/matched synthetic/);
  await assert.rejects(buildXiFormation(raw.trim(),await snapshotXiRoster(profiles,roster,observed),
    {mode:"observer",ids:[],row:1}),/pin/);
});
test("XI03 exposes missing, changed, ambiguous or unavailable inventory instead of falling back",async()=>{
  for(const [input,state] of [[[],"tag_missing"],[[{...model,digest:"d".repeat(64)}],"digest_changed"],[null,"inventory_unavailable"]]){
    const snapshot=await snapshotXiRoster(profiles,roster,input);
    assert.equal(snapshot.participants[0].availability,state);
    assert.equal(snapshot.participants[0].model.digest,model.digest);
    await assert.rejects(buildXiFormation(raw,snapshot,{mode:"individual",ids:["desk:01"],row:1}),/available/);
  }
  await assert.rejects(snapshotXiRoster(profiles,roster,[model,model]),/Ambiguous/);
});
test("XI03 fails stale writers, profile/model drift, corrupt history and interrupted storage without overwriting",async()=>{
  let saved=null,fail=false;
  const store={getItem:k=>{assert.equal(k,PLAN_KEY);return saved;},setItem:(k,v)=>{assert.equal(k,PLAN_KEY);if(fail)throw Error("quota");saved=v;}};
  const plan=await make("full"),o={store,expected:null,plan,fresh:plan,fixtureRaw:raw,active:()=>true};
  for(const [ps,rs,inventory] of [
    [[{name:"Renamed",role:"brainc"},...profiles.slice(1)],roster,observed],
    [profiles,{...roster,revision:4},observed],
    [profiles,roster,[]]
  ]){
    const fresh=await buildXiFormation(raw,await snapshotXiRoster(ps,rs,inventory),{mode:"full",ids:[],row:1});
    await assert.rejects(appendXiPlan({...o,fresh}),/changed/);
  }
  await assert.rejects(appendXiPlan({...o,active:()=>false}),/Office closed/);
  fail=true;await assert.rejects(appendXiPlan(o),/quota/);assert.equal(saved,null);
  fail=false;const token=await appendXiPlan(o),first=saved;
  assert.equal((await readXiPlans(saved,raw))[0].sha256,token.sha256);
  await assert.rejects(appendXiPlan(o),/changed/);
  await assert.rejects(appendXiPlan({...o,expected:saved}),/Duplicate/);
  await assert.rejects(readXiPlans(saved.replace('"authority":"none"','"authority":"dispatch"'),raw),/reconstructed/);
  assert.equal(saved,first);
});
