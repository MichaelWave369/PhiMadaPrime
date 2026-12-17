import test from "node:test";
import assert from "node:assert/strict";
import {preparePDFPhiRequest} from "../src/pdfphi-office-request.mjs";
import {MISSION} from "../src/pdfphi-office-return.mjs";

test("portable request is fixed, canonical, bounded, and carries no grant",()=>{
  const data=preparePDFPhiRequest(1000,"e7fbfc8c-880d-4e06-bf68-485d4813bc58");
  const req=JSON.parse(data);
  assert.deepEqual(Object.keys(req),Object.keys(req).sort());
  assert.equal(req.expires-req.issued,900);
  assert.equal(req.planSha,MISSION.plan);
  assert.equal(req.authority,"none");
  assert.equal(req.repository,MISSION.repo);
  assert.ok(!Object.hasOwn(req,"command"));
  assert.throws(()=>preparePDFPhiRequest(1000,"arbitrary"),/identity/);
});
