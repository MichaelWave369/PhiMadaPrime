import assert from 'node:assert/strict';
import test from 'node:test';
import {readFile} from 'node:fs/promises';
import {preparePDFPhiRequest} from '../src/pdfphi-office-request.mjs';
import {MISSION,P02,pdfphiMission,verifyPDFPhiReturn,packetDigest} from '../src/pdfphi-office-return.mjs';

const id='78b6e812-273f-4c04-9a85-754445ad81ac';
const now=1797648000;
test('P01 retains the original byte format and P02 selects a separate inert pin',()=>{
  const v1=JSON.parse(preparePDFPhiRequest(now,id));
  const v2=JSON.parse(preparePDFPhiRequest(now,id,'p02'));
  assert.deepEqual(v1,{authority:'none',base:MISSION.base,candidate:MISSION.candidate,expires:now+900,id,issued:now,planSha:MISSION.plan,repository:MISSION.repo,schema:'phimada.office.pdfphi-request.v1'});
  assert.deepEqual(v2,{...v1,candidate:P02.candidate,planSha:P02.plan,schema:P02.schema});
  assert.notEqual(v1.candidate,v2.candidate);
  assert.throws(()=>pdfphiMission('../p02'),/Unknown fixed/);
  assert.throws(()=>preparePDFPhiRequest(Number.MAX_SAFE_INTEGER,id,'p02'),/clock/);
});
test('P02 evidence requires a separately prepared or recovered request pin',async()=>{
  const bytes=new TextEncoder().encode('{}');
  await assert.rejects(verifyPDFPhiReturn(bytes,'0'.repeat(64),null,'p02'),/exact P02 request/);
  await assert.rejects(verifyPDFPhiReturn(bytes,'0'.repeat(64),'1'.repeat(64),'p02'),/SHA-256 mismatch/);
  await assert.rejects(verifyPDFPhiReturn(bytes,await packetDigest(bytes),'1'.repeat(64),'p02'),/canonical/);
});
test('Native and JS pins agree and use different mailbox namespaces',async()=>{
  const rust=await readFile(new URL('../src-tauri/src/pdfphi_mailbox_ipc.rs',import.meta.url),'utf8');
  for(const mission of [MISSION,P02])for(const pin of [mission.base,mission.candidate,mission.plan])assert.ok(rust.includes(pin));
  assert.match(rust,/"phimada\.office\.pdfphi-request\.v1", "pdfphi-mailbox-v1"/);
  assert.match(rust,/"phimada\.office\.pdfphi-request\.v3", "pdfphi-mailbox-v3"/);
});
