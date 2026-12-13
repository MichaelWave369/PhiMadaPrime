import test from "node:test";
import assert from "node:assert/strict";
import {accepted,assign,candidates,ledger} from "../src/voice-ledger.mjs";
const digest="a".repeat(64),model="local:4b",binding={model,digest,budget:128};
test("require current matching inventory with exact digest and size",()=>{
  const row={name:model,sha256:digest,backend:"ollama-local-endpoint",availability:"advertised_not_executed",size_bytes:12};
  const registry={models:[row],ollama_status:"advertised_this_refresh"};
  const good={name:model,digest,bytes:12};
  assert.deepEqual(candidates(registry,[good]),[row]);
  for(const patch of [{digest:"b".repeat(64)},{bytes:11},{name:"other"}])
    assert.deepEqual(candidates(registry,[{...good,...patch}]),[]);
  assert.deepEqual(candidates({...registry,ollama_status:"stored"},[good]),[]);
});
test("assignment changes survive reload independently across all twelve slots",()=>{
  let v=ledger(null);
  for(let n=0;n<120;n++)v=assign(v,n%12,{...binding,model:"m"+n},n);
  assert.equal(v.events.length,96);
  v=assign(v,3,null,120);
  assert.deepEqual(ledger(JSON.stringify(v)),v);
  assert.equal(v.slots[3],null);
  assert.equal(v.slots[2].model,"m110");
  for(const model of ["x:cloud","x-cloud","ollama.com/x",""])
    assert.throws(()=>assign(v,0,{...binding,model},1));
  assert.throws(()=>ledger("broken"));
});
test("reject mismatched receipts, excessive tokens, cancellation and unwanted authority",()=>{
  const turn={...binding,desk:2},result={...turn,tokens:8,text:"ok",authority:"none"};
  const job_receipt={job_id:"id",lane:"ollama",outcome:"succeeded",cancel_requested:false};
  assert.ok(accepted({job_receipt,result},"id",turn));
  for(const patch of [{desk:1},{digest:"b".repeat(64)},{tokens:129},{authority:"write"},{text:""}])
    assert.ok(!accepted({job_receipt,result:{...result,...patch}},"id",turn));
  for(const patch of [{job_id:"bad"},{lane:"foundry"},{cancel_requested:true},{outcome:"failed"}])
    assert.ok(!accepted({job_receipt:{...job_receipt,...patch},result},"id",turn));
});
