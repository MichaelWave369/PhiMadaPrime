import test from "node:test";
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import {verifyPDFPhiReturn,packetDigest,MISSION} from "../src/pdfphi-office-return.mjs";

function ordered(x){
  if(Array.isArray(x))return x.map(ordered);
  if(x&&typeof x==="object")return Object.fromEntries(Object.keys(x).sort().map(k=>[k,ordered(x[k])]));
  return x;
}
const bytes=x=>Buffer.from(JSON.stringify(ordered(x))+"\n");
const b64=b=>Buffer.from(b).toString("base64");
const patch=Buffer.from((await readFile(new URL("./fixtures/pdfphi-office-p01.patch.b64",import.meta.url),"ascii")).trim(),"base64");
async function fixture({fail=false,plan=MISSION.plan,authority="none"}={}){
  const reservation=bytes({candidate:MISSION.candidate,chromium:"synthetic",node:"synthetic",planSha:plan});
  const names=fail?["core"]:["core","types","build","browser"];
  const log=Buffer.from("fixture log, not live execution\n");
  const body={status:fail?"FAILED":"REVIEW_READY",authority,patchSha:await packetDigest(patch),
    reservationSha:await packetDigest(reservation),steps:await Promise.all(names.map(async name=>
      ({name,duration_ms:2,exit:fail?1:0,stop:null,logSha:await packetDigest(log)})))};
  return {schema:"phimada.office.pdfphi-return.v1",files:{reservation:b64(reservation),patch:b64(patch),
    receipt:b64(bytes({body,sha256:await packetDigest(bytes(body))})),
    logs:Object.fromEntries(names.map(n=>[n,b64(log)]))}};
}
async function review(packet){
  const data=bytes(packet);
  return verifyPDFPhiReturn(data,await packetDigest(data));
}
test("fixed PDFPhi return verifies the expected patch and preserves success or failure without authority",async()=>{
  assert.equal(MISSION.dispatch,false);
  assert.equal(MISSION.publication,false);
  const ready=await review(await fixture());
  assert.equal(ready.status,"REVIEW_READY");
  assert.equal(ready.origin,"imported_lab_evidence");
  assert.equal(ready.authority,"none");
  assert.equal(ready.steps.length,4);
  assert.equal((await review(await fixture({fail:true}))).status,"FAILED");
});
test("refuse changed logs, outer digest, duplicate keys, wrong plans, or incoming authority",async()=>{
  const p=await fixture();
  await assert.rejects(verifyPDFPhiReturn(bytes(p),"0".repeat(64)),/mismatch/);
  const duplicate=Buffer.from(bytes(p).toString().replace('{"files":','{"files":{},"files":'));
  await assert.rejects(verifyPDFPhiReturn(duplicate,await packetDigest(duplicate)),/Duplicate/);
  p.files.logs.core=b64("altered");
  await assert.rejects(review(p),/log bytes/);
  await assert.rejects(review(await fixture({plan:"1".repeat(64)})),/Reservation/);
  await assert.rejects(review(await fixture({authority:"execute"})),/identity/);
});
