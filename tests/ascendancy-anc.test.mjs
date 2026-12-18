import test from "node:test";
import assert from "node:assert/strict";
import {inspectAnc} from "../src/ascendancy-anc.mjs";
import {ledgerKey,propose,replay} from "../src/payroll.mjs";

const hash=n=>n.toString(16).padStart(64,"0");
const proof=(n,desk)=>({head:hash(1),model:hash(2),peerModel:hash(3),task:"t"+n,review:"r"+n,
  job:"j"+n,peerJob:"p"+n,finish:hash(n*2),peerFinish:hash(n*2+1),work:hash(n+1000),desk,peer:12});
const scores={activity:"Training",quality:100,coherence:100,passed:true};
const view=(raw,desk=1,id="office-c01")=>inspectAnc({id,desk,store:{
  getItem:key=>{assert.equal(key,ledgerKey);return raw;},setItem:()=>assert.fail("Unexpected write")
}});
test("only existing payroll decisions populate the exact desk's simulated ANC and allocations",()=>{
  let raw=null;
  for(let i=1;i<=9;i++)raw=propose(raw,proof(i,1),{...scores,passed:i!==9},i).next;
  raw=propose(raw,proof(10,2),scores,10).next;
  const t=view(raw), a=replay(raw).accounts[0];
  assert.deepEqual([t.available,t.education,t.compute,t.lifetime,t.verified,t.decisions],
    [a.available,a.education,a.compute,a.lifetime,a.verified,a.history.length]);
  assert.deepEqual([t.available,t.education,t.compute,t.lifetime,t.verified,t.decisions],[8400,2400,1200,12000,8,9]);
  assert.equal(t.recent.length,8);
  assert.equal(t.recent[0].task,"t9");
  assert.equal(t.recent[0].amount,0);
  assert.ok(t.recent.every(x=>x.task!=="t10"));
  assert.equal(t.authority,"none");
  assert.equal(t.classification,"LOCAL_SIMULATION");
  assert.deepEqual(view(raw),t);
  assert.equal(view(raw,2,"office-c02").lifetime,1500);
});
test("empty is distinct from invalid, stale claims cannot fill an account, and duplicates fail closed",()=>{
  assert.equal(view(null).ledgerPresent,false);
  assert.equal(view(null).education,0);
  const raw=propose(null,proof(1,1),scores,1).next, [entry]=JSON.parse(raw);
  assert.throws(()=>view(JSON.stringify([entry,entry])),/already has a decision/);
  assert.throws(()=>view(JSON.stringify([{...entry,amount:-1}])),/Invalid payroll receipt/);
  assert.throws(()=>view(raw,2),/Desk identity mismatch/);
  assert.throws(()=>view("not json"));
  assert.throws(()=>view("x".repeat(8*1024*1024+1)),/review limit/);
});
