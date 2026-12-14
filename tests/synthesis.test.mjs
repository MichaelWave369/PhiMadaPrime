import test from "node:test";
import assert from "node:assert/strict";
import {project} from "./project-fixture.mjs";
import {audit,decision,closing} from "../src/coordination.mjs";
import {blank,compile,excerpts,objective,verify,admitted} from "../src/synthesis.mjs";
test("explicit closing lines only, no majority authorization",()=>{
  assert.equal(closing("First\nHOLD — insufficient memory"),"HOLD");
  assert.equal(closing("GO TO BASELINE or HOLD"),"Unclear");
  assert.equal(closing("REVISE\nMore detail"),"Unclear");
  assert.equal(closing("HOLDER"),"Unclear");
});
test("questions and disputes survive until a reasoned resolution",async()=>{
  const f=project(),r=await audit(f,f.recover),d=blank(r);
  d.notes.forEach(n=>Object.assign(n,{state:"Support",finding:"Measure baseline"}));
  assert.equal(compile(r,d).complete,false);
  d.plan.fill("Test");assert.equal(compile(r,d).complete,true);
  Object.assign(d.notes[0],{state:"Dispute",issue:"Budget?",against:8});
  assert.deepEqual(compile(r,d).outstanding,[1]);
  assert.match(objective(1,d.notes[0]),/desk 8/);
  d.notes[0].state="Resolved";assert.equal(compile(r,d).complete,false);
  d.notes[0].resolution="Bound the test.";
  const packet=compile(r,d);
  assert.equal(packet.complete,true);assert.equal(packet.authority,"none");
  assert.doesNotMatch(JSON.stringify(packet),/PRIVATE|Synthetic passage/);
  assert.equal((await excerpts(f,r.rows[0],f.recover))[0].passage,"Synthetic passage");
  d.notes[0].against=1;assert.throws(()=>compile(r,d));
});
test("stale decision, changed evidence and inbox drift fail closed",async()=>{
  const f=project(),r=await audit(f,f.recover),d=blank(r);
  const approval=decision(r,f.head,"Approve synthesis plan","Checked");
  assert.equal(admitted(r,{...approval,action:"Hold"}),false);
  await verify(r,approval,async()=>f,f.recover);
  await assert.rejects(verify(r,approval,async()=>({...f,head:"d".repeat(64)}),f.recover));
  delete f.bundles["job-2"];
  await assert.rejects(verify(r,approval,async()=>f,f.recover));
  assert.throws(()=>compile({...r,rows:r.rows.slice(1)},d));
});
test("an explicit hold or revision cannot be discarded with Support",async()=>{
  const f=project();
  f.bundles["job-1"].finish.data.proposal.response+="\nHOLD";
  f.bundles["job-3"].finish.data.proposal.response+="\nREVISE";
  const r=await audit(f,f.recover),d=blank(r);
  d.notes.forEach(n=>Object.assign(n,{state:"Support",finding:"Example"}));
  d.plan.fill("Example");
  assert.deepEqual(compile(r,d).outstanding,[1,2]);
});
