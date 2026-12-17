import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {inspectLocalObservation} from "../src/ironbridge-observation.mjs";

const base={schema:"IronBridge.LocalObservation.v1",classification:"native_os_snapshot",authority:"none",admission:"not_evaluated",
  os:"windows",arch:"x86_64",available_parallelism:24,physical_ram:{free_bytes:8*2**30,total_bytes:32*2**30},
  collection_ms:2,cpu_load:null,dedicated_guest_disk:null,gpu:null,npu:null,runner:null};
test("IB03 displays bounded observed values but never produces an eligible admission",()=>{
  const v=inspectLocalObservation(base,2);
  assert.equal(v.status,"OBSERVATION_ONLY");assert.equal(v.availableParallelism,24);
  assert.equal(v.validForMs,4998);
  const w=inspectLocalObservation({...base,available_parallelism:null,physical_ram:null},3);
  assert.equal(w.status,"HOLD_MISSING");assert.equal(w.ram,null);
  assert.equal(inspectLocalObservation({...base,physical_ram:{...base.physical_ram,free_bytes:0}},3).status,"OBSERVATION_ONLY");
});
test("IB03 refuses missing, stale, malformed, synthetic and authority-bearing replies",()=>{
  for(const elapsed of [5000,Infinity,NaN,-1,0])assert.throws(()=>inspectLocalObservation(base,elapsed),/stale|timing/);
  for(const v of [null,{...base,schema:"IronBridge.NodeObservation.v1"},{...base,admission:"approved"},{...base,collection_ms:5000},
    {...base,classification:"synthetic_fixture"},{...base,authority:"run"},{...base,available_parallelism:4097},
    {...base,gpu:{free:1}},{...base,runner:"idle"},{...base,hostname:"fixture"},{...base,os:"other"},
    {...base,physical_ram:{free_bytes:3,total_bytes:2}},{...base,physical_ram:{free_bytes:0,total_bytes:2**53}}])
    assert.throws(()=>inspectLocalObservation(v,3));
});
test("IB03 command is limited to existing read-only OS counters and epoch fence",()=>{
  const source=readFileSync(new URL("../src-tauri/src/ironbridge_ipc.rs",import.meta.url),"utf8");
  assert.match(source,/working_epoch\(\)/);assert.match(source,/observe\(&office, epoch/);
  assert.match(source,/social_ipc::memory\(\)/);assert.match(source,/compare_exchange/);
  assert.doesNotMatch(source,/local_runtime|data_root|Command::|reqwest|nvml|admission\.begin|std::fs/);
});
