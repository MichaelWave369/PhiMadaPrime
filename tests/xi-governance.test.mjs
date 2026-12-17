import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {createHash} from "node:crypto";
import {PLAN_KEY,appendXiPlan,buildXiFormation,snapshotXiRoster} from "../src/xi-formation.mjs";
import {COLLECTIVE_KEY,appendXiCollective,previewXiCollective} from "../src/xi-collective.mjs";
import {HANDOFF_KEY,appendXiHandoff,previewXiHandoff} from "../src/xi-handoff.mjs";
import {GOVERNANCE_KEY,TTL_MS,appendXiGovernance,readXiGovernance,sessionActions} from "../src/xi-governance.mjs";

const fixture=readFileSync(new URL("../src/fixtures/xi-addressing-v1.json",import.meta.url),"utf8");
async function setup(){
  let elapsed=1000000;
  const m=new Map(),store={getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v)};
  const profiles=Array.from({length:12},(_,i)=>({name:"Agent "+(i+1),role:"brainc"}));
  const roster=await snapshotXiRoster(profiles,{revision:0,current:profiles.map(()=>({pin:null,locked:false}))},null);
  const common={store,fixture,active:()=>true,now:()=>elapsed};
  const get=()=>({...common,raw:store.getItem(GOVERNANCE_KEY),handoffRaw:store.getItem(HANDOFF_KEY),
    collectiveRaw:store.getItem(COLLECTIVE_KEY),plansRaw:store.getItem(PLAN_KEY)});
  async function event(plan,input){
    const args={...common,raw:store.getItem(COLLECTIVE_KEY),plansRaw:store.getItem(PLAN_KEY),pin:plan.sha256};
    return appendXiCollective({...args,preview:await previewXiCollective({...args,input})});
  }
  async function handoff(row,mode="team"){
    const ids=mode==="team"?["desk:01","office:mikey"]:[];
    const plan=await buildXiFormation(fixture,roster,{mode,ids,row});
    await appendXiPlan({...common,fixtureRaw:fixture,plan,fresh:plan,expected:store.getItem(PLAN_KEY)});
    const contribution=await event(plan,{kind:"contribution",slot:"desk:01",position:"dissent",text:"Synthetic objection"});
    const candidate=await event(plan,{kind:"candidate",format:"summary",refs:[contribution.sha256],text:"Synthetic summary only."});
    await event(plan,{kind:"review",candidate:candidate.sha256,disposition:"retain_for_local_review"});
    const params={...get(),raw:store.getItem(HANDOFF_KEY),formationPin:plan.sha256};
    const packet=await previewXiHandoff(params);
    await appendXiHandoff({...params,preview:packet});
    return {plan,packet};
  }
  const act=(packet,action,extra={})=>appendXiGovernance({...get(),packetPin:packet.sha256,action,...extra});
  return {store,m,get,handoff,event,act,advance:n=>elapsed+=n,read:()=>readXiGovernance(get())};
}
test("XI09 independently approves two distinct targets; duplicate reservation and outcome recording fail",async()=>{
  const x=await setup();
  const a=await x.handoff(1),b=await x.handoff(3);
  for(const [p,outcome,phase] of [[a.packet,"observe_fixture","simulated_observed"],[b.packet,"refuse_fixture","simulated_refused"]]){
    await assert.rejects(x.act(p,"reserve"),/unspent/);
    await x.act(p,"open");
    const approval=await x.act(p,"approve");
    const reservation=await x.act(p,"reserve");
    assert.equal(reservation.record.prior_approval,approval.sha256);
    await assert.rejects(x.act(p,"reserve"),/unspent/);
    const recorded=await x.act(p,outcome);
    assert.equal(recorded.record.prior_reservation,reservation.sha256);
    assert.equal(recorded.record.after,phase);
    assert.equal(recorded.record.authority,"none");
    assert.equal(recorded.record.delivery,"not_attempted");
    await assert.rejects(x.act(p,outcome),/unresolved/);
  }
  const r=await x.read();
  assert.deepEqual(r.sessions.map(s=>s.reservations),[1,1]);
  assert.equal(r.rows.length,8);
});
test("XI09 cold replay never resumes an unresolved reservation; uncertain or stopped outcomes fence replacements",async()=>{
  const x=await setup(),a=await x.handoff(1);
  await x.act(a.packet,"open");await x.act(a.packet,"approve");await x.act(a.packet,"reserve");
  const before=new Map(x.m),cold=await readXiGovernance({...x.get(),store:{getItem:k=>before.get(k)??null}});
  assert.equal(cold.sessions[0].phase,"reserved");
  assert.deepEqual(sessionActions(cold.sessions[0],1000001,true),["observe_fixture","refuse_fixture","record_unknown","stop"]);
  assert.deepEqual(x.m,before);
  const stopped=await x.act(a.packet,"stop");
  assert.equal(stopped.record.after,"uncertain_hold");
  assert.equal(stopped.record.outcome,"unknown");
  await assert.rejects(x.act(a.packet,"reserve"),/unspent/);
  await assert.rejects(x.act(a.packet,"observe_fixture"),/unresolved/);
  const alternate=await x.handoff(1,"full");
  await assert.rejects(x.act(alternate.packet,"open"),/replacement or retry/);
  assert.equal((await x.read()).sessions[0].outcome,"unknown");
});
test("XI09 expiry, revoke, exact candidate drift and clock rollback prevent reservation",async()=>{
  const x=await setup(),a=await x.handoff(1),b=await x.handoff(3);
  await x.act(a.packet,"open");await x.act(a.packet,"approve");
  await assert.rejects(x.act(a.packet,"reserve",{now:(()=>{let n=0;return ()=>1000000+(n++?TTL_MS:0);})()}),/expired before save/);
  x.advance(TTL_MS);
  await assert.rejects(x.act(a.packet,"reserve"),/expired/);
  assert.equal((await x.act(a.packet,"expire")).record.after,"expired");
  await x.act(b.packet,"open");
  await assert.rejects(x.act(b.packet,"approve",{now:()=>0}),/rollback/);
  await x.act(b.packet,"approve");
  await x.event(b.plan,{kind:"contribution",slot:"office:mikey",position:"concern",text:"New evidence"});
  await assert.rejects(x.act(b.packet,"reserve"),/no longer current/);
  assert.equal((await x.act(b.packet,"revoke")).record.after,"revoked");
  assert.deepEqual((await x.read()).sessions.map(s=>s.phase),["expired","revoked"]);
});
test("XI09 rejects stale writers, altered/resealed history, stopped Office, and interrupted storage",async()=>{
  const x=await setup(),{packet}=await x.handoff(1);
  const initial=x.get();
  await x.act(packet,"open");
  const retained=x.get();
  await assert.rejects(x.act(packet,"open",initial),/evidence changed/);
  await assert.rejects(x.act(packet,"approve",{active:()=>false}),/closed/);
  await assert.rejects(x.act(packet,"approve",{store:{getItem:x.store.getItem,setItem:()=>{throw Error("quota");}}}),/quota/);
  const sealed=JSON.parse(retained.raw);
  sealed[0].record.authority="send";
  sealed[0].sha256=createHash("sha256").update(JSON.stringify([GOVERNANCE_KEY,null,sealed[0].record])).digest("hex");
  await assert.rejects(readXiGovernance({...retained,raw:JSON.stringify(sealed)}),/reconstructed/);
  assert.deepEqual(x.get(),retained);
});
