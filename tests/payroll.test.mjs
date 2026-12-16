import test from "node:test";
import assert from "node:assert/strict";
import {fixture} from "./peer-fixture.mjs";
import {award,inspect,ledgerKey,propose,recordDecision,replay,treasury} from "../src/payroll.mjs";

const scores={activity:"Lemma",quality:90,coherence:80,passed:true};
function office(){
  const f=fixture(),b=f.bundles["job-2"];
  b.start.data.request.settings.digest=b.finish.data.proposal.observed_model_digest="e".repeat(64);
  const board={head:"a".repeat(64),tasks:f.tasks};
  const data=new Map();
  const env={store:{getItem:key=>data.get(key)??null,setItem:(k,v)=>data.set(k,v)},
    read:async()=>board,recover:f.recover,active:()=>true};
  return {f,board,env,data,look:()=>inspect(board,f.peer.task.id,f.recover)};
}
test("PoVC bounds, rounding and failed verification",()=>{
  assert.equal(award(scores),3600);
  assert.equal(award({...scores,passed:false}),0);
  assert.equal(award({...scores,activity:"Verification",quality:33,coherence:33}),54);
  for(const quality of [NaN,-1,101,3.1,"1"])assert.throws(()=>award({...scores,quality}));
  assert.throws(()=>award({...scores,activity:"constructor"}));
});
test("approval debits once, conserves treasury and retains no task text",async()=>{
  const {look,env,data}=office(),{proof}=await look();
  const plan=propose(null,proof,scores);
  assert.equal(data.size,0);
  await recordDecision(plan,env);
  assert.equal(data.get(ledgerKey),plan.next);
  assert.doesNotMatch(plan.next,/backup|HIDDEN/);
  const {accounts,remaining}=replay(data.get(ledgerKey)),a=accounts[0];
  assert.equal(accounts.length,12);
  assert.equal(remaining+a.available+a.education+a.compute,treasury);
  assert.deepEqual([a.available,a.education,a.compute,a.lifetime,a.verified],[2520,720,360,3600,1]);
  assert.equal(accounts[1].lifetime,0);
  await assert.rejects(recordDecision(plan,env));
  assert.throws(()=>propose(plan.next,proof,{...scores,activity:"Training"}));
  assert.throws(()=>replay(plan.next.replace('"amount":3600','"amount":9999')));
});
test("decline records zero and cannot be resubmitted under another category",async()=>{
  const {proof}=await office().look();
  const {next}=propose(null,proof,{...scores,passed:false});
  assert.equal(replay(next).remaining,treasury);
  assert.equal(replay(next).accounts[0].verified,0);
  assert.throws(()=>propose(next,proof,scores));
});
test("self-review, same model, stale inbox, closed office and failed storage leave no partial credit",async()=>{
  for(const change of [
    ({f})=>f.peer.task.desk=1,
    ({f})=>f.source.task.stage="held",
    ({board})=>board.head="d".repeat(64),
    ({f})=>f.bundles["job-2"].finish.data.proposal.observed_model_digest=f.bundles["job-2"].start.data.request.settings.digest="b".repeat(64),
    ({f})=>f.bundles["job-1"].finish.data.admission.cancel_requested=true,
    ({env})=>env.active=()=>false,
    ({env})=>env.store.setItem=()=>{throw Error("Quota");}
  ]){
    const o=office(),plan=propose(null,(await o.look()).proof,scores);
    change(o);await assert.rejects(recordDecision(plan,o.env));assert.equal(o.data.size,0);
  }
});
test("identical output on new tasks and overdraw are blocked",async()=>{
  const {proof}=await office().look();
  const distinct=i=>({...proof,task:"t"+i,review:"r"+i,job:"j"+i,peerJob:"p"+i,
    finish:(i*3).toString(16).padStart(64,"0"),peerFinish:(i*3+1).toString(16).padStart(64,"0"),
    work:(i*3+2).toString(16).padStart(64,"0")});
  const full={...scores,quality:100,coherence:100};
  let raw=propose(null,distinct(1),full).next;
  assert.throws(()=>propose(raw,{...distinct(2),work:distinct(1).work},full));
  for(let i=2;i<=73;i++)raw=propose(raw,distinct(i),full).next;
  assert.throws(()=>propose(raw,distinct(74),full),/Insufficient/);
});
