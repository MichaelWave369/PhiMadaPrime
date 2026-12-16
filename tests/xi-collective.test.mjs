import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {appendXiPlan,buildXiFormation,PLAN_KEY,snapshotXiRoster} from "../src/xi-formation.mjs";
import {COLLECTIVE_KEY,appendXiCollective,collectiveView,previewXiCollective,readXiCollective} from "../src/xi-collective.mjs";

const fixture=readFileSync(new URL("../src/fixtures/xi-addressing-v1.json",import.meta.url),"utf8");
const note=(slot,position="proposal",text="Text")=>({kind:"contribution",slot,position,text});
const draft=(refs,format="synthesis",text="Consider the limits.")=>({kind:"candidate",format,refs,text});
const review=candidate=>({kind:"review",candidate,disposition:"retain_for_local_review"});
async function setup(){
  const store=new Map();store.getItem=k=>store.get(k)??null;store.setItem=(k,v)=>store.set(k,v);
  const profiles=Array.from({length:12},(_,i)=>({name:"Agent "+(i+1),role:"brainc"}));
  const roster=await snapshotXiRoster(profiles,{revision:0,current:profiles.map(()=>({pin:null,locked:false}))},null);
  const pins={};
  for(const [mode,ids] of [["observer",[]],["individual",["office:mikey"]],["team",["desk:02","office:ori","desk:01"]],
    ["executive",["office:relay","office:mikey"]],["full",[]]]){
    const plan=await buildXiFormation(fixture,roster,{mode,ids,row:1});
    await appendXiPlan({store,expected:store.getItem(PLAN_KEY),plan,fresh:plan,fixtureRaw:fixture,active:()=>true});
    pins[mode]=plan.sha256;
  }
  const fixed={store,plansRaw:store.getItem(PLAN_KEY),fixture,active:()=>true};
  const raw=()=>store.getItem(COLLECTIVE_KEY);
  const preview=(input,pin=pins.team)=>previewXiCollective({...fixed,raw:raw(),pin,input});
  const save=(preview,extras={})=>appendXiCollective({...fixed,raw:raw(),preview,...extras});
  const add=async(input,pin)=>save(await preview(input,pin));
  const view=async(pin=pins.team)=>{const {plans,rows}=await readXiCollective(raw(),fixed.plansRaw,fixture);return collectiveView(plans,rows,pin);};
  return {store,pins,fixed,raw,preview,save,add,view};
}
test("XI05 partial and dissent evidence stays attributable to the operator and review binds exact draft",async()=>{
  const {add,view}=await setup();
  const d=await add(note("desk:01","dissent","<em>Do not proceed</em>"));
  const p=await add(note("desk:02"));
  const v=await view();
  assert.deepEqual(v.refs,[p.sha256,d.sha256]);
  assert.deepEqual(v.missing,["office:ori"]);
  assert.equal(v.slots[1].availability,"not_connected");
  const c=await add(draft(v.refs));
  assert.deepEqual(c.record.detail.dissent_refs,[d.sha256]);
  assert.equal(c.record.detail.coverage,"partial");
  assert.equal(c.record.authorship,"operator_self_attested");
  assert.equal(c.record.participant_response,false);
  const r=await add(review(c.sha256));
  assert.deepEqual((await view()).review,r);
  assert.equal(r.record.authority,"none");
  assert.equal(r.record.delivery,"not_attempted");
});
test("XI05 changed contributions and superseding drafts invalidate old review, preserve evidence",async()=>{
  const {add,view,preview}=await setup();
  const a=await add(note("desk:01","dissent"));
  const c=await add(draft([a.sha256]));
  const r=await add(review(c.sha256));
  await assert.rejects(preview(review(c.sha256)),/unreviewed/);
  const b=await add(note("desk:01","concern","Refined concern"));
  assert.equal(b.record.detail.supersedes,a.sha256);
  assert.equal((await view()).stale,true);
  assert.equal((await view()).review,null);
  await assert.rejects(preview(review(c.sha256)),/unchanged/);
  const newer=await add(draft([b.sha256],"summary"));
  await assert.rejects(preview(review(c.sha256)),/latest/);
  assert.deepEqual((await view()).history,[a,c,r,b,newer]);
});
test("XI05 rejects missing, wrong, duplicate and mixed-formation references or unselected slots",async()=>{
  const {pins,preview,add,view}=await setup();
  for(const mode of ["observer","individual"])await assert.rejects(preview(note("desk:01"),pins[mode]),/sealed formation/);
  await assert.rejects(preview(note("desk:03")),/Invalid slot/);
  await assert.rejects(preview(note("desk:01","dissent","\u202EHidden")),/plain-text/);
  const a=await add(note("desk:02")),b=await add(note("desk:01","concern"));
  await assert.rejects(preview(note("desk:02")),/Duplicate/);
  const elsewhere=await add(note("desk:02"),pins.full);
  for(const refs of [[],[a.sha256],[b.sha256,a.sha256],[a.sha256,a.sha256],[a.sha256,elsewhere.sha256]])
    await assert.rejects(preview(draft(refs)),/every current/);
  await add(draft([a.sha256,b.sha256]));
  await assert.rejects(preview({refs:[a.sha256,b.sha256],text:"Consider the limits.",format:"synthesis",kind:"candidate"}),/Duplicate/);
  const exec=await add(note("office:relay"),pins.executive);
  assert.equal(exec.record.participant_response,false);
  assert.deepEqual((await view(pins.executive)).missing,["office:mikey"]);
  assert.equal((await view(pins.full)).slots.length,16);
});
test("XI05 rejects concurrent changes, noncanonical records and interrupted storage without overwrite",async()=>{
  const {store,fixed,raw,preview,save}=await setup();
  const a=await preview(note("desk:02")),b=await preview(note("desk:01"));
  await save(a);
  const before=raw();
  await assert.rejects(save(b,{raw:null}),/changed/);
  const next=await preview(note("desk:01"));
  await assert.rejects(save(next,{active:()=>false}),/closed/);
  await assert.rejects(save(next,{store:{...store,getItem:k=>k===PLAN_KEY?null:store.getItem(k)}}),/changed/);
  await assert.rejects(save(next,{store:{getItem:store.getItem,setItem:()=>{throw Error("quota");}}}),/quota/);
  await assert.rejects(save({...next,record:{...next.record,authority:"send"}}),/reviewed preview/);
  await assert.rejects(readXiCollective(before.replace('"participant_response":false','"participant_response":true'),fixed.plansRaw,fixture),/reconstructed/);
  assert.equal(raw(),before);
  assert.equal(store.getItem(PLAN_KEY),fixed.plansRaw);
});
