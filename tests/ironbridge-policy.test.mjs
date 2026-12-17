import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {createHash} from "node:crypto";
import {canonical,fingerprint} from "../src/ironbridge-plan.mjs";
import {evaluateIronBridge,POLICY,replayIronBridge} from "../src/ironbridge-policy.mjs";
import {encodeTrace,fixtureContext,fixtureEvents,fixtureGraph,fixtureId,fixturePlan,fixtureReplay,fixtureTime} from "../src/ironbridge-fixtures.mjs";
const at=fixtureTime;
test("IB01 exact positive CPU candidate is only review-ready and policy refuses each independent bad witness",async()=>{
  const plan=await fixturePlan(),w=fixtureContext(plan),graph=fixtureGraph(plan);
  const gate=(p=plan,witness=w,extra={})=>evaluateIronBridge({plan:p,witness,graph,at,...extra});
  const good=await gate();
  assert.equal(good.status,"READY_FOR_REVIEW");
  assert.equal(good.authority,"none");assert.equal(good.reward,"none");
  const cases=[
    ["public_or_unapproved_execution_repo",{...plan,execution:{...plan.execution,visibility:"public"}},w],
    ["public_or_unapproved_execution_repo",{...plan,execution:{...plan.execution,repo:"902"}},w],
    ["telemetry_missing",plan,{...w,telemetry:null}],
    ["telemetry_stale_or_future",plan,{...w,telemetry:{...w.telemetry,at:at-5001}}],
    ["telemetry_stale_or_future",plan,{...w,telemetry:{...w.telemetry,at:at+1}}],
    ["resource_unknown",plan,{...w,telemetry:{...w.telemetry,ram:null}}],
    ["epoch_mismatch",plan,{...w,expected_epoch:9}],
    ["recipe_or_workflow_unreviewed",{...plan,recipe:{...plan.recipe,id:"unreviewed_fixture"}},w],
    ["policy_pin_changed",{...plan,policy:"d".repeat(64)},w],
    ["desktop_busy_or_unknown",plan,{...w,telemetry:{...w.telemetry,user:"busy"}}],
    ["native_busy_or_unknown",plan,{...w,telemetry:{...w.telemetry,native:"busy"}}],
    ["fixture_lane_unavailable",plan,{...w,telemetry:{...w.telemetry,runner:"unknown"}}],
    ["grant_canceled",plan,{...w,grant:"canceled"}],["grant_expired",plan,{...w,grant:"expired"}],
    ["plan_expired",{...plan,expires:at},w],
    ["budget_over_ceiling",{...plan,budget:{...plan.budget,cpu:9}},w],
    ["ram_reserve",plan,{...w,telemetry:{...w.telemetry,ram:{total:32768,free:18431}}}],
    ["disk_reserve",plan,{...w,telemetry:{...w.telemetry,disk:{total:102400,free:55295}}}],
    ["cpu_capacity",plan,{...w,telemetry:{...w.telemetry,cpu:{logical:2,load:0}}}],
    ...["gpu","npu"].map(capability=>["accelerator_unknown",{...plan,budget:{...plan.budget,capability}},w]),
    ["accelerator_lane_not_qualified",{...plan,budget:{...plan.budget,capability:"gpu"}},
      {...w,telemetry:{...w.telemetry,gpu:{evidence:"e".repeat(64),vram:{total:12288,free:10000}}}}],
    ...["commit","model","recipe","tree","workflow"].map(k=>["revision_or_digest_changed",plan,
      {...w,witness:{...w.witness,pins:{...w.witness.pins,[k]:"f".repeat(["commit","tree"].includes(k)?40:64)}}}]),
    ["revision_or_digest_changed",plan,{...w,witness:{...w.witness,source_repo:"999"}}],
    ["revision_or_digest_changed",plan,{...w,witness:{...w.witness,desk_profile:"f".repeat(64)}}]
  ];
  for(const [why,p,v] of cases){const r=await gate(p,v);assert.equal(r.status,"HOLD",why);assert(r.reasons.includes(why),JSON.stringify(r));}
  assert((await gate(plan,w,{otherLease:true})).reasons.includes("competing_simulated_lease"));
  assert.equal((await gate(plan,{...w,telemetry:{...w.telemetry,user:"busy",native:"busy"}},
    {stopped:true,otherLease:true})).reasons.slice(0,4).join(","),
    "emergency_stop,desktop_busy_or_unknown,native_busy_or_unknown,competing_simulated_lease");
});
test("IB01 replay binds approval, fresh epoch, single simulated lease and terminal result",async()=>{
  const {events,plan,expected,approval,lease}=await fixtureEvents();
  const good=await fixtureReplay(events);
  assert.deepEqual(good.events.map(e=>e.status),["READY_FOR_REVIEW","APPROVED_SIMULATED","RESERVED_SIMULATED","RUNNING_SIMULATED","SIMULATED_SUCCESS"]);
  assert.equal(good.execution,"not_performed");assert.equal(good.reward,"none");assert.equal(good.simulated_holder,null);
  const result=good.events.at(-1).result;
  assert.equal(result.lease_sha256,lease);assert.equal(result.authority,"none");assert.equal(result.reward,"none");
  const changed=structuredClone(events);changed[2].approval="d".repeat(64);
  assert.equal((await fixtureReplay(changed)).events[2].reason,"approval_pin_changed");
  const epoch=structuredClone(events);epoch[2].context=fixtureContext(plan,at+2,4);
  assert.equal((await fixtureReplay(epoch)).events[2].reason,"observation_identity_changed");
  const late=structuredClone(events.slice(0,3));late[2].at=at+POLICY.arm_ms+1;
  assert.equal((await fixtureReplay(late)).events.at(-1).reason,"approval_expired");
  const finishAt=at+3+plan.budget.deadline_ms;
  assert.equal((await fixtureReplay([...events.slice(0,4),{...events[4],at:finishAt}])).missions[0].phase,"UNKNOWN");
  const future=[...events,{kind:"reserve",at:at+5,id:plan.id,expected,approval,context:fixtureContext(plan,at+5)}];
  assert.equal((await fixtureReplay(future)).events.at(-1).reason,"no_valid_unspent_basis");
  const duplicate=[...events,{...events[0],at:at+5}];
  assert.equal((await fixtureReplay(duplicate)).events.at(-1).reason,"duplicate_mission");
});
test("IB01 stop, restart, reset and uncertainty preserve fences and do not restore old grants",async()=>{
  const {events,plan,expected,approval}=await fixtureEvents({reservedOnly:true});
  const cold=await fixtureReplay(events);
  assert.equal(cold.missions[0].recovery,"hold_unresolved_no_resume");
  const hold=[...events,{kind:"restart",at:at+4,id:null},{kind:"reset",at:at+5,id:null}];
  const after=await fixtureReplay(hold);
  assert.equal(after.missions[0].phase,"UNKNOWN");
  assert.equal(after.simulated_holder,plan.id);
  assert.equal(after.events.at(-1).reason,"reset_requires_stop_and_no_unresolved_lease");
  const blockedPlan=await fixturePlan(2,after.head);
  const blocked=await fixtureReplay([...hold,{kind:"preview",id:blockedPlan.id,at:at+6,plan:blockedPlan,graph:fixtureGraph(blockedPlan),context:fixtureContext(blockedPlan,at+6)}]);
  assert(blocked.events.at(-1).policy.reasons.includes("emergency_stop"));
  assert(blocked.events.at(-1).policy.reasons.includes("competing_simulated_lease"));
  const beforeReserve=[...events.slice(0,2),{kind:"emergency_stop",at:at+2,id:null},{kind:"reset",at:at+3,id:null},
    {kind:"reserve",at:at+4,id:plan.id,expected,approval,context:fixtureContext(plan)}];
  const reset=await fixtureReplay(beforeReserve);
  assert.equal(reset.events[3].status,"RESET_NO_RESUME");
  assert.equal(reset.missions[0].phase,"STOPPED");
  assert.equal(reset.events.at(-1).reason,"no_valid_unspent_basis");
  const revoked=await fixtureReplay([...events.slice(0,2),{kind:"revoke",at:at+2,id:plan.id,expected},events[2]]);
  assert.equal(revoked.missions[0].phase,"REVOKED");
  assert.equal(revoked.events.at(-1).reason,"no_valid_unspent_basis");
});
test("IB01 dependency pins and expected-head fences are exact; no dependency auto-approves",async()=>{
  const {events,plan}=await fixtureEvents(),done=await fixtureReplay(events),next=await fixturePlan(2,done.head);
  const at2=at+6,graph=[...fixtureGraph(plan),{id:next.id,depends:[plan.id]}];
  next.dependencies=[{id:plan.id,receipt:done.events.at(-1).result.sha256}];
  const input={kind:"preview",id:next.id,plan:next,graph,at:at2,context:fixtureContext(next,at2)};
  assert.equal((await fixtureReplay([...events,input])).events.at(-1).status,"READY_FOR_REVIEW");
  const wrong=structuredClone(input);wrong.plan.dependencies[0].receipt="9".repeat(64);
  assert((await fixtureReplay([...events,wrong])).events.at(-1).policy.reasons.includes("dependency_receipt_missing_or_changed"));
  const stale=structuredClone(input);stale.plan.expected_head=null;
  assert.equal((await fixtureReplay([...events,stale])).events.at(-1).reason,"stale_expected_head");
  const cycle=structuredClone(input);cycle.graph[0].depends=[next.id];
  assert((await fixtureReplay([...events,cycle])).events.at(-1).policy.reasons.includes("dependency_cycle"));
  const orphan={...input,graph:[{id:next.id,depends:[fixtureId(99)]}]};
  assert((await fixtureReplay([...events,orphan])).events.at(-1).policy.reasons.includes("graph_unbound"));
});
test("IB01 replay checks an independent digest pin and has no effect imports or adapters",async()=>{
  const {events}=await fixtureEvents(),trace=encodeTrace(events);
  const a=await replayIronBridge(trace),b=await replayIronBridge(trace,{expectedHead:a.head});
  assert.equal(canonical(a),canonical(b));
  let prior=null;
  for(const event of a.events){
    const {sha256,...body}=event;
    assert.equal(body.prior,prior);
    assert.equal(createHash("sha256").update(canonical(body)).digest("hex"),sha256);prior=sha256;
  }
  await assert.rejects(replayIronBridge(trace,{expectedHead:"0".repeat(64)}),/chain head differs/);
  await assert.rejects(replayIronBridge(trace.replace('"decision":"approve"','"decision":"decline"'),{expectedHead:a.head}),/chain head differs/);
  await assert.rejects(replayIronBridge(encodeTrace(events.map(e=>e.kind==="review"?{...e,authority:"send"}:e))),/event/);
  const spy=()=>{throw Error("effect invoked");};
  const prev=globalThis.fetch;globalThis.fetch=spy;
  try{assert.equal((await replayIronBridge(trace)).execution,"not_performed");}finally{globalThis.fetch=prev;}
  for(const name of ["plan","policy","fixtures"]){
    const src=readFileSync(new URL("../src/ironbridge-"+name+".mjs",import.meta.url),"utf8");
    assert.doesNotMatch(src,/\b(?:fetch|XMLHttpRequest|WebSocket|invoke|localStorage|setTimeout|writeFile|spawn|execFile)\s*\(/);
    for(const [,path] of src.matchAll(/from\s+"([^"]+)"/g))assert.match(path,/^\.\/ironbridge-[a-z]+\.mjs$/);
  }
});

test("IB01 two synthetic approvals do not overcommit the one-slot rehearsal",async()=>{
  const a=await fixtureEvents({reservedOnly:true}),base=a.events.slice(0,2);
  const b=await fixturePlan(2,(await fixtureReplay(base)).head),expected=await fingerprint(b),context=fixtureContext(b,at+2);
  const setup=[...base,{kind:"preview",id:b.id,at:at+2,plan:b,graph:fixtureGraph(b),context},
    {kind:"review",id:b.id,at:at+3,expected,decision:"approve",context}];
  const approval=(await fixtureReplay(setup)).head;
  const result=await fixtureReplay([...setup,{...a.events[2],at:at+4},{kind:"reserve",id:b.id,at:at+5,expected,approval,context}]);
  assert.equal(result.simulated_holder,a.plan.id);
  assert.equal(result.events.at(-1).reason,"policy_hold");
  assert(result.events.at(-1).policy.reasons.includes("competing_simulated_lease"));
  assert.equal(result.missions[1].phase,"APPROVED_SIMULATED");
  assert.equal(result.missions[1].lease,null);
});

test("IB01 published vectors replay against fixed separate chain pins",async()=>{
  const vectors=JSON.parse(readFileSync(new URL("./fixtures/ironbridge-ib01-vectors.json",import.meta.url),"utf8"));
  assert.equal(vectors.policy_sha256,await fingerprint(POLICY));
  for(const v of vectors.cases){
    const trace=canonical(v.trace);
    assert.equal(createHash("sha256").update(trace).digest("hex"),v.trace_sha256);
    const r=await replayIronBridge(trace,{expectedHead:v.expected_head});
    assert.deepEqual(r.events.map(e=>e.status),v.statuses);
    assert.equal(r.execution,"not_performed");
  }
});
