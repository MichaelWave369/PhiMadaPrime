import test from "node:test";
import assert from "node:assert/strict";
import {ACTIVE_GEMS,SUPPORT_GEMS,previewGems} from "../src/ascendancy-gems.mjs";

test("composition is typed, ordered and invariant under support selection order",()=>{
  const ids=["schema-check","independent-review","replay-record"];
  const a=previewGems("theorem-outline",ids);
  const b=previewGems("theorem-outline",[...ids].reverse());
  assert.deepEqual(a,b);
  assert.equal(a.input,"math.brief.v1");
  assert.equal(a.output,"review.record.v1");
  assert.deepEqual(a.stages.map(s=>s.id),["theorem-outline",...ids]);
  assert.equal(a.authority,"none");assert.equal(a.estimatedMemory,null);
  assert.equal(a.classification,"INERT_PREVIEW");
});

test("unknown, duplicate, incompatible, conflicting and over-budget compositions fail closed",()=>{
  assert.throws(()=>previewGems("shell",[]),/Unknown/);
  assert.throws(()=>previewGems("review-plan",["shell"]),/Unsupported/);
  assert.throws(()=>previewGems("review-plan",["schema-check","schema-check"]),/distinct/);
  assert.throws(()=>previewGems("theorem-outline",["bounds-check"]),/Unsupported/);
  assert.throws(()=>previewGems("simulation-plan",["bounds-check","schema-check"]),/same stage/);
  assert.throws(()=>previewGems("review-plan",["independent-review"]),/needs a validator/);
  assert.throws(()=>previewGems("review-plan",["schema-check","independent-review"],2),/budget/);
  assert.throws(()=>previewGems("review-plan",[],Infinity),/budget/);
});

test("every admitted catalog subset and budget has a finite contiguous type flow and no mutable catalog alias",()=>{
  let admitted=0;
  for(const active of ACTIVE_GEMS)for(let mask=0;mask<16;mask++){
    const selected=SUPPORT_GEMS.filter((_,i)=>mask&(1<<i));
    for(let budget=1;budget<=4;budget++){
      const validators=selected.filter(s=>s.slot==="validator").length;
      const expected=selected.length+1<=budget&&selected.every(s=>s.accepts.includes(active.id))&&validators<=1&&(!selected.some(s=>s.slot==="reviewer")||validators===1);
      const run=()=>previewGems(active.id,selected.map(s=>s.id),budget);
      if(!expected){assert.throws(run);continue;}
      const plan=run();admitted++;
      assert.equal(plan.stages.length,selected.length+1);
      assert.ok(plan.stages.slice(1).every((s,i)=>s.input===plan.stages[i].output));
      assert.equal(new Set(plan.stages.map(s=>s.id)).size,plan.stages.length);
      assert.equal(plan.authority,"none");
      plan.stages[0].dependencies.push("not-a-real-dependency");
      assert.deepEqual(run().stages[0].dependencies,["model:text"]);
    }
  }
  assert.ok(admitted>0);
});
