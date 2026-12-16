import test from "node:test";
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {exportFormation} from "../src/academy-formation.mjs";
import {canonical} from "../src/academy-transcript.mjs";
import {prepareEnsemble,startReview,stepReview,ensembleRecord} from "../src/academy-ensemble.mjs";

const profile="a".repeat(64),ctx={desk:1,profile,role:"brainc"};
const file=async (mark,override={})=>{
  const raw=await exportFormation({...ctx,config:{stage:0,modules:[0]},moduleIds:["uncertaintyHandling"],
    model:{name:"demo:local",digest:mark.repeat(64)},transcriptHead:"e".repeat(64),transferVerdict:"f".repeat(64),...override});
  return {raw,pin:JSON.parse(raw).sha256};
};
const a=await file("b"),b=await file("c");
const make=()=>prepareEnsemble([a,b],ctx,60);

test("two different pins compose into a deterministic ordered plan with no inherited evidence",async()=>{
  const result=await make();
  assert.deepEqual(result,await make());
  assert.notEqual(result.sha256,(await prepareEnsemble([b,a],ctx,60)).sha256);
  assert.deepEqual(result.body.seats.map(s=>s.seat),["proposer","challenger"]);
  assert.equal(result.body.authority,"none");
  assert.equal(result.body.dispatches,0);
  assert.equal(result.body.qualification,"none");
  assert.ok(!canonical(result).includes("e".repeat(64)));
  assert.ok(!canonical(result).includes("f".repeat(64)));
  assert.throws(()=>result.body.seats.push(null));
});
test("incompatible profile, duration, packet pin and aliases are refused",async()=>{
  await assert.rejects(prepareEnsemble([a,await file("b",{model:{name:"alias",digest:"b".repeat(64)}})],ctx,60),/distinct/);
  await assert.rejects(prepareEnsemble([a,await file("c",{desk:2})],ctx,60),/desk profile/);
  await assert.rejects(prepareEnsemble([a,await file("c",{profile:"d".repeat(64)})],ctx,60),/desk profile/);
  await assert.rejects(prepareEnsemble([a,{...b,pin:a.pin}],ctx,60));
  await assert.rejects(prepareEnsemble([a,b],ctx,61));
  await assert.rejects(prepareEnsemble([a,b,b],ctx,60));
});
test("expiry beats a late close; wall/suspend, monotonic and clock anomalies fail closed",async()=>{
  const r=startReview(await make(),{wall:1000,mono:1});
  await assert.rejects(ensembleRecord(r),/Close/);
  const open=stepReview(r,{wall:60999,mono:200});
  assert.equal(open.status,"open");
  assert.equal(stepReview(open,{wall:61000,mono:201},true).status,"expired");
  assert.equal(stepReview(r,{wall:1010,mono:60001}).status,"expired");
  assert.equal(stepReview(open,{wall:1000,mono:201}).status,"clock_invalid");
  assert.equal(stepReview(open,{wall:61000,mono:199}).status,"clock_invalid");
  const closed=stepReview(r,{wall:1200,mono:250},true);
  assert.equal(stepReview(closed,{wall:80000,mono:80000}),closed);
  const raw=await ensembleRecord(closed),p=JSON.parse(raw);
  assert.equal(p.body.execution,"not_attempted");
  assert.equal(p.body.status,"closed");
  assert.equal(p.sha256,createHash("sha256").update(canonical([p.schema,p.body])).digest("hex"));
});
