import test from "node:test";
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {readFileSync} from "node:fs";
import {craftRecipe,inspectCraft} from "../src/ascendancy-crafting.mjs";

test("pinned scientist and architect contracts yield distinct deterministic untested recipes",async()=>{
  const a=await craftRecipe("scientist"),b=await craftRecipe("architect");
  assert.deepEqual(await craftRecipe("scientist"),a);
  assert.notEqual(a.receipt,b.receipt);
  assert.equal(a.receipt,createHash("sha256").update(JSON.stringify(a.body)).digest("hex"));
  assert.equal(a.body.source.artifactSchema,"phiscientist.study.v1");
  assert.equal(b.body.source.artifactSchema,"phiarchitect.spatial-plan.v1");
  for(const file of ["model_registry.rs","office_registry.rs"]){
    const source=readFileSync(new URL("../src-tauri/src/"+file,import.meta.url),"utf8");
    assert.equal(a.body.source.commit,source.match(/const SOURCE: &str = "([a-f0-9]{40})";/)?.[1],
      "Craft references must follow the deliberately reviewed native source pin.");
  }
  assert.equal(a.body.classification,"UNTESTED_RECIPE");
  assert.equal(a.body.authority,"none");
  assert.equal(a.body.qualification,"none");
  assert.deepEqual(a.body.handoff,{from:"phiscientist.study.v1",to:"evidence.brief.v1",kind:"manual-review-brief",state:"not_implemented"});
  assert.deepEqual(a.body.composition.stages.map(s=>s.id),["review-plan","schema-check","independent-review","replay-record"]);
  assert.deepEqual(await inspectCraft(a.raw,a.receipt),a);
});
test("changed pins, commands, qualified flags, unknown versions and tampered details refuse even with replacement hash",async()=>{
  const {raw,receipt}=await craftRecipe("architect");
  const variant=edit=>{
    const {body}=JSON.parse(raw);edit(body);
    return JSON.stringify({body,receipt:createHash("sha256").update(JSON.stringify(body)).digest("hex")});
  };
  for(const changed of [
    variant(b=>b.source.expectedCheckpoint="1".repeat(64)),
    variant(b=>b.source.specialist="developer"),
    variant(b=>b.schema="phimada.ascendancy.craft.v2"),
    variant(b=>b.handoff.state="implemented"),
    variant(b=>b.qualification="verified"),
    variant(b=>b.steps=["echo"]),
    variant(b=>b.composition.authority="dispatch"),
    raw.replace('"receipt":','"receipt":null,"receipt":'),
    raw.replace(receipt,"9".repeat(64)),raw+"\n"," ".repeat(16385)
  ])await assert.rejects(inspectCraft(changed));
  await assert.rejects(craftRecipe("__proto__"));
  await assert.rejects(inspectCraft(raw,"5".repeat(64)),/does not match/);
});
