import test from "node:test";
import assert from "node:assert/strict";
import {rehearse} from "../src/rehearsal.mjs";

test("isolated replay completes twelve reviewed chains with no live clearance",async()=>{
  const [a,b]=await Promise.all([rehearse(),rehearse()]);
  assert.equal(a.outcome,"passed",a.failure);
  assert.deepEqual(a,b);
  assert.equal(a.authority,"none");
  assert.equal(a.synthetic,true);
  assert.equal(a.liveReadiness,"Not assessed");
  assert.equal(a.desks.length,12);
  assert.ok(a.desks.every((d,i)=>d.desk===i+1&&d.reviewer!==d.desk));
  assert.equal(a.desks[0].position,"GO TO BASELINE");
  assert.equal(a.desks[7].position,"HOLD");
  assert.match(a.desks[0].resolution,/12 GiB/);
  assert.match(a.fixtureHead,/^[a-f0-9]{64}$/);
  a.desks[0].resolution="changed";
  assert.notEqual(a.desks[0].resolution,b.desks[0].resolution);
});
test("every injected fault has a checked result and clean recovery",async()=>{
  const r=await rehearse();
  assert.deepEqual(r.checks.map(x=>x.title),[
    "Twelve assignments","RAM below estimate","VRAM minimum unconfirmed","Stop during reply",
    "Uncertain attempt held","Checkpoint restored","No duplicate work","Peer correction linked",
    "Corrupt receipt isolated","Clean evidence restored","Conflict held","Planning exercise complete"
  ]);
});
test("digest failure holds the exercise without a completion report",async t=>{
  t.mock.method(crypto.subtle,"digest",async()=>{throw Error("Synthetic digest failure");});
  const r=await rehearse();
  assert.equal(r.outcome,"held");
  assert.match(r.failure,/digest failure/);
  assert.equal(r.authority,"none");
  assert.equal(r.plan,undefined);
});
