import test from "node:test";
import assert from "node:assert/strict";
import {briefs,relay} from "../src/mission.mjs";
import {audit,decision} from "../src/coordination.mjs";
import {fixture} from "./peer-fixture.mjs";

function project(){
  const f=fixture();
  f.tasks.length=0;
  function add(desk,brief,model){
    const {task,record}=f.add(desk,brief,"Synthetic passage PRIVATE");
    const b=f.bundles[record.jobId];
    record.digest=b.finish.sha256=f.tasks.length.toString(16).padStart(64,"0");
    b.start.data.request.settings.digest=b.finish.data.proposal.observed_model_digest=model.repeat(64);
    return {task,record};
  }
  for(const [i,brief] of briefs.entries()){
    const src=add(i+1,brief,"a"),to=(i+1)%12+1;
    add(to,relay(src.task,src.record,"Synthetic passage PRIVATE","Synthetic passage","Challenge this",to),"b");
  }
  return {head:"c".repeat(64),...f};
}
test("12 cross-desk pairs produce a private planning decision only",async()=>{
  const f=project(),report=await audit(f,f.recover);
  assert.equal(report.rows.filter(x=>x.ready).length,12);
  assert.doesNotMatch(JSON.stringify(report),/PRIVATE|Synthetic passage/);
  const d=decision(report,f.head,"Approve synthesis plan","Read all twelve.");
  assert.equal(d.authority,"none");
  assert.throws(()=>decision(report,"d".repeat(64),"Hold","Changed"));
  assert.throws(()=>decision(report,f.head,"Execute","No"));
});
test("stale, duplicate, incomplete, same-model and mismatched reviews hold approval",async()=>{
  for(const change of [
    f=>f.tasks.push(f.tasks[0]),f=>f.tasks[0].stage="held",f=>f.tasks[1].history=[],
    f=>f.tasks[1].desk=1,f=>f.tasks[0].brief+=" edited",
    f=>delete f.bundles["job-1"],f=>f.bundles["job-1"].start.data.request.settings.prior=["old"],
    f=>f.bundles["job-2"].start.data.request.settings.digest=f.bundles["job-2"].finish.data.proposal.observed_model_digest="a".repeat(64)
  ]){
    const f=project();change(f);
    const report=await audit(f,f.recover);
    assert.equal(report.rows[0].ready,false);
    assert.throws(()=>decision(report,f.head,"Approve synthesis plan","Premature"));
    assert.equal(decision(report,f.head,"Hold","Investigate").authority,"none");
  }
});
test("empty project never reads unrelated replies",async()=>{
  const f=fixture();
  const report=await audit({head:"f".repeat(64),tasks:f.tasks},()=>assert.fail());
  assert.ok(report.rows.every(r=>r.status==="Unassigned"));
});
