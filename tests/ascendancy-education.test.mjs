import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {exportSkillPack} from "../src/academy-skillpack.mjs";
import {inspectCurriculum,inspectEnrollment} from "../src/ascendancy-education.mjs";

const raw=readFileSync(new URL("./fixtures/hogphi-hf01-synthetic.json",import.meta.url),"utf8");
const e=JSON.parse(raw), pin=e.record.admission.model;
const review=(extra={})=>inspectEnrollment({raw,id:"office-c01",desk:1,pin,inventoryConfirmed:true,...extra});

test("upstream HogPhi HΦ01 synthetic core fixture verifies offline for one exact desk",async()=>{
  const a=await review({expectedReceipt:e.receipt});
  assert.equal(a.receipt,e.receipt);
  assert.equal(a.student,"phimada:desk-01");
  assert.equal(a.competence,"unverified");
  assert.equal(a.authority,"none");
  assert.equal(a.modelStatus,"matches last advertised pin");
  assert.equal(a.receiptStatus,"matches supplied receipt");
  assert.equal((await review({pin:{...pin,digest:"f".repeat(64)}})).modelStatus,"historical or different model");
  assert.equal((await review({inventoryConfirmed:false})).modelStatus,"not compared");
  await assert.rejects(review({desk:2,id:"office-c02"}),/not for this/);
  await assert.rejects(review({expectedReceipt:"9".repeat(64)}),/does not match/);
});

test("bogus qualification, duplicate JSON properties, invalid encoding and evidence substitution fail closed",async()=>{
  const cases=[raw.replace('"unverified"','"verified"'),raw.replace('"none"','"dispatch"'),
    raw.replace('"receipt":','"receipt":null,"receipt":'),raw.replace("Synthetic Student One","Other student"),
    raw+" ", " ".repeat(16385), JSON.stringify(e.record.admission)];
  for(const changed of cases)await assert.rejects(review({raw:changed}));
});

test("skill pack is a separate built-in curriculum; it cannot carry exams or credentials",async()=>{
  const bytes=await exportSkillPack({stage:0,modules:[0,5]});
  const result=await inspectCurriculum(bytes);
  assert.equal(result.classification,"instruction_and_public_practice_only");
  assert.deepEqual(result.courses,["systems","verification"]);
  assert.equal(result.authority,"none");
  assert.equal(result.fixtures,9);
  await assert.rejects(inspectCurriculum(raw));
  await assert.rejects(review({raw:bytes}));
  await assert.rejects(inspectCurriculum(bytes.replace('"authority":"none"','"authority":"dispatch"')));
});
