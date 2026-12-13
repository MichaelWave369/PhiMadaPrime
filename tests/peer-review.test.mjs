import test from "node:test";
import assert from "node:assert/strict";
import {fixture} from "./peer-fixture.mjs";
import {trace,correction} from "../src/peer-review.mjs";
const check=(f,row=f.peer)=>trace(f.tasks,row.task,row.record,f.recover);
const draft=p=>correction(p,"One copy can fail.","Propose a restore test.");
test("exact multi-line handoff, private exclusions and revision replay",async()=>{
  const f=fixture(),p=await check(f),brief=draft(p);
  assert.equal(p.source.digest,p.reviewer.digest);
  assert.doesNotMatch(brief,/HIDDEN/);
  const r=f.add(1,brief,"Test an isolated restore.");
  assert.equal((await check(f,r)).revised.text,"Test an isolated restore.");
  r.task.desk=3;await assert.rejects(check(f,r));
});
test("stale sources, changed passages, drift, held work and self-review fail closed",async()=>{
  for(const mutate of [
    f=>f.source.task.stage="held",f=>f.peer.task.desk=1,
    f=>f.bundles["job-1"].finish.data.proposal.response="Changed",
    f=>f.bundles["job-2"].finish.data.proposal.observed_model_digest="c".repeat(64),
    f=>f.bundles["job-2"].finish.data.admission.cancel_requested=true,
    f=>f.source.record.digest="a".repeat(64),f=>f.tasks.shift()
  ]){const f=fixture();mutate(f);await assert.rejects(check(f));}
});
test("reject invented, oversized and missing critique",async()=>{
  const p=await check(fixture());
  for(const c of ["","invented","Φ".repeat(2200)]){
    assert.throws(()=>correction({...p,reviewer:{...p.reviewer,text:"Φ".repeat(2200)}},c,"Test"));
  }
});
test("a plausible-looking edited correction cannot establish a verified chain",async()=>{
  const f=fixture(),r=f.add(1,draft(await check(f)).replace("One copy","Two copies"),"Result");
  await assert.rejects(check(f,r));
});
test("different model identities are retained and hidden reviewer history is refused",async()=>{
  const f=fixture(),review=f.bundles["job-2"];
  review.start.data.request.settings.digest=review.finish.data.proposal.observed_model_digest="e".repeat(64);
  const chain=await check(f);
  assert.notEqual(chain.source.digest,chain.reviewer.digest);
  review.start.data.request.settings.prior=[{job_id:"earlier"}];
  await assert.rejects(check(f));
  review.start.data.request.settings.prior=[];
  const revision=f.add(1,draft(chain),"Response");
  f.bundles["job-3"].start.data.request.settings.instructions="extra instructions";
  await assert.rejects(check(f,revision));
});
