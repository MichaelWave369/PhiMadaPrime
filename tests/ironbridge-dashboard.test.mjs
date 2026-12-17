import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {reviewDashboardFixture,dashboardCases,VECTOR_SHA256} from "../src/ironbridge-dashboard.mjs";
const raw=readFileSync(new URL("./fixtures/ironbridge-ib01-vectors.json",import.meta.url),"utf8");
test("IB02 preview evaluates only the first fixture event; deliberate replay reconstructs all recorded events",async()=>{
  for(const id of Object.keys(dashboardCases)){
    const first=await reviewDashboardFixture(raw,id,"preview"),all=await reviewDashboardFixture(raw,id,"replay");
    assert.equal(first.events.length,1);
    assert.equal(first.events[0].action,"preview");
    assert.equal(first.vectorSha,VECTOR_SHA256);
    assert.equal(first.unresolved,false);
    assert.equal(first.authority,"none");
    assert.equal(all.head,all.expectedHead);
    assert.equal(all.execution,"not_performed");
    assert.equal(all.reward,"none");
    assert.deepEqual(all,await reviewDashboardFixture(raw,id,"replay"));
  }
});
test("IB02 exposes public-target hold and unresolved restart rather than inventing approval or recovery",async()=>{
  const held=await reviewDashboardFixture(raw,"public_target_held","preview");
  assert.equal(held.phase,"HOLD");
  assert(held.policy.reasons.includes("public_or_unapproved_execution_repo"));
  const restart=await reviewDashboardFixture(raw,"restart_after_reservation","replay");
  assert.equal(restart.phase,"UNKNOWN");assert(restart.unresolved);
  assert.equal(restart.node.source,"synthetic_fixture");assert.equal(restart.events.at(-1).status,"RECOVERY_HOLD");
});
test("IB02 rejects changed or resealed fixture bytes and unsupported controls",async()=>{
  const data=JSON.parse(raw);
  data.cases[0].expected_head=data.cases[1].expected_head;
  for(const changed of [raw.trim(),JSON.stringify(data),raw.replace("SYNTHETIC","EXTERNAL")+" ", "x".repeat(32769)])
    await assert.rejects(reviewDashboardFixture(changed,"cpu_fixture_success","replay"),/bytes differ|size limit/);
  await assert.rejects(reviewDashboardFixture(raw,"constructor","preview"),/fixed/);
  await assert.rejects(reviewDashboardFixture(raw,"cpu_fixture_success","dispatch"),/fixed/);
});
