import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { reviewConstructHandoff } from "../src/construct-handoff.mjs";
const sample = readFileSync(new URL("../integrations/construct/funk-sync.synthetic.json", import.meta.url), "utf8");
const obj = () => JSON.parse(sample);
test("accepts synthetic proposal, never grants authority", () => {
  assert.deepEqual(reviewConstructHandoff(sample), {accepted:true, authority:"none", execution:"blocked", proposal:obj()});
});
test("rejects malformed, oversized, null, arrays and objects", () => {
  for (const input of ["{", " ".repeat(4097), "null", "[]", {}, null]) assert.equal(reviewConstructHandoff(input).accepted, false);
});
test("rejects extra fields, dispatch, false evidence, wrong producer and schema", () => {
  for (const change of [{command:"run"}, {authority:"execute"}, {status:"approved"}, {evidence:"observed"}, {producer:"unknown"}, {format:"phi.construct.handoff/2"}, {id:"../x"}]) {
    assert.deepEqual(reviewConstructHandoff(JSON.stringify({...obj(),...change})), {accepted:false,authority:"none",execution:"blocked"});
  }
});
test("rejects out-of-range and inconsistent parameter data", () => {
  for (const change of [{offsetHz:5}, {leftHz:0}, {durationSeconds:31}, {rightHz:"104"}, {leftHz:100.5}, {extra:true}]) {
    assert.equal(reviewConstructHandoff(JSON.stringify({...obj(),parameters:{...obj().parameters,...change}})).accepted,false);
  }
});
