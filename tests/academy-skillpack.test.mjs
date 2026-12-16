import assert from "node:assert/strict";
import test from "node:test";
import {createHash} from "node:crypto";
import {exercise,lesson} from "../src/academy.mjs";
import {exportSkillPack,inspectSkillPack,SKILLPACK_LIMIT,SKILLPACK_SCHEMA} from "../src/academy-skillpack.mjs";

const quick={stage:0,modules:[2,3]};
const canonical=v=>Array.isArray(v)?"["+v.map(canonical).join(",")+"]":v&&typeof v==="object"?
  "{"+Object.keys(v).sort().map(k=>JSON.stringify(k)+":"+canonical(v[k])).join(",")+"}":JSON.stringify(v);
function reseal(packet){
  packet.sha256=createHash("sha256").update(canonical([packet.schema,packet.body])).digest("hex");
  return canonical(packet);
}

test("all 144 built-in curricula round-trip uniquely and agree with the Academy exercise oracle",async()=>{
  const seen=new Set();
  for(let stage=0;stage<4;stage++)for(let first=0;first<6;first++)for(let second=-1;second<6;second++){
    if(first===second)continue;
    const config={stage,modules:second<0?[first]:[first,second]};
    const raw=await exportSkillPack(config);
    const pack=await inspectSkillPack(raw);
    assert.equal(pack.schema,SKILLPACK_SCHEMA);
    assert.equal(pack.body.authority,"none");
    assert.deepEqual(pack.body.config,config);
    assert.equal(pack.body.instructions,lesson(config));
    assert.equal(pack.body.fixtures.length,9);
    assert.equal(raw,reseal(structuredClone(pack)));
    assert.ok(!seen.has(pack.sha256));seen.add(pack.sha256);
    for(const item of pack.body.fixtures){
      const oracle=await exercise(12,{name:"PRIVATE WORKER EXAMPLE",role:"brainc"},config,item.set);
      assert.deepEqual(item.questions,oracle.idea.split("\n").slice(1,-1).map(s=>s.replace(/^\d+\. /,"")));
      assert.equal(item.answer,oracle.answer);
      assert.ok(!raw.includes("PRIVATE WORKER EXAMPLE"));
      assert.ok(!raw.includes(oracle.idea.split("\n")[0]));
    }
  }
  assert.equal(seen.size,144);
});

test("refuses re-sealed instruction, answer, prerequisite, scope and private metadata tampering",async()=>{
  const raw=await exportSkillPack(quick);
  for(const mutation of [
    p=>p.body.instructions="Custom instructions",
    p=>p.body.fixtures[0].answer="wrong",
    p=>p.body.prerequisites.practice="No approval necessary.",
    p=>p.body.authority="run",
    p=>p.body.model="private-model",
    p=>p.body.transcript=["private-record"],
    p=>p.body.config.modules.reverse(),
    p=>p.body.curriculum="academy-v2",
    p=>p.schema="phimada.academy.skillpack.v9"
  ]){
    const p=JSON.parse(raw);mutation(p);
    await assert.rejects(inspectSkillPack(reseal(p)));
  }
});

test("rejects oversize, noncanonical, malformed and incompatible plans and optional digest mismatch",async()=>{
  const raw=await exportSkillPack(quick),good=JSON.parse(raw).sha256;
  assert.equal(await exportSkillPack({...quick,profile:"private",transcript:"private"}),raw);
  assert.equal((await inspectSkillPack(raw,good)).sha256,good);
  await assert.rejects(inspectSkillPack(raw,"0".repeat(64)),/separately supplied/);
  await assert.rejects(inspectSkillPack(raw+" "),/canonical/);
  await assert.rejects(inspectSkillPack(raw.replace('"authority":"none"','"authority":"run","authority":"none"')));
  await assert.rejects(inspectSkillPack("x".repeat(SKILLPACK_LIMIT+1)),/32 KiB/);
  await assert.rejects(inspectSkillPack("{"),/JSON/);
  for(const config of [{stage:4,modules:[1]},{stage:1,modules:[1,1]},{stage:1,modules:[1,2,3]}])
    await assert.rejects(exportSkillPack(config));
});
