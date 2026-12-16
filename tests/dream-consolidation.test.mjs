import test from "node:test";
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {canonical} from "../src/academy-transcript.mjs";
import {consolidateDream,verifyDreamExperience} from "../src/dream-consolidation.mjs";
const sha=x=>createHash("sha256").update(x).digest("hex");
const uuid=n=>"60000000-0000-0000-0000-"+String(n).padStart(12,"0");
function fixture(n=1,status="succeeded",completion="STOP_REPORTED"){
  const schema="phimada.dream-desk.history.v1",pin="e".repeat(64);
  const startData={job_id:uuid(n),requested_unix_ms:1000+n,request:{session_id:uuid(999),role:"brainc",model:"local",
    output_tokens:2048,mode:"cpu",idea:"original private question",settings:{digest:pin,context:8192}}};
  const raw=JSON.stringify(startData),start={schema,data:startData,sha256:sha(raw)};
  const p={model:"local",role:"brainc",requested_tokens:2048,runtime:{mode:"cpu",provider:"ollama_loopback",requested_context_tokens:8192},observed_model_digest:pin,
    completion,classification:"OLLAMA_RESPONSE_UNVERIFIED_PROPOSAL",dispatch_authority:false,merge_authority:false,response:"A proposal only."};
  const finishData={start_sha256:start.sha256,admission:{schema:"phimada.admission.receipt.v1",lane:"ollama",
    job_id:uuid(n),outcome:status,cancel_requested:false},proposal:status==="succeeded"?p:null,error:null};
  const end=status==="missing"?null:JSON.stringify(finishData);
  return {schema:"phimada.dream-desk.portable.v1",authority:"none",start,
    finish:end===null?null:{schema,data:finishData,sha256:sha(end)},education_witness:{start_json:raw,finish_json:end}};
}
test("exact deterministic portable consolidation preserves failures, token caps and interruptions",async()=>{
  const inputs=[fixture(2,"timed_out"),fixture(1,"succeeded","TOKEN_LIMIT_REACHED"),fixture(3,"missing")];
  const raw=await consolidateDream(inputs,"Investigate these limits.");
  assert.equal(raw,await consolidateDream(inputs.reverse(),"Investigate these limits."));
  const p=await verifyDreamExperience(raw,JSON.parse(raw).sha256);
  assert.equal(p.body.promotion,"none");assert.equal(p.body.interpretation.kind,"human_note_unverified");
  assert.deepEqual(p.body.sources.map(x=>[x.observation.outcome,x.observation.completion]),
    [["succeeded","TOKEN_LIMIT_REACHED"],["timed_out",null],["interrupted_unconfirmed",null]]);
  assert.deepEqual(p.body.sources[0].original,inputs.find(b=>b.start.data.job_id===uuid(1)));
});
test("corrupt, duplicate, oversized and empty inputs fail without implicit repair",async()=>{
  const copy=fixture();copy.finish.data.proposal.response="different";
  await assert.rejects(consolidateDream([copy],"note"),/witness/);
  await assert.rejects(consolidateDream([fixture(),fixture()],"note"),/Duplicate/);
  await assert.rejects(consolidateDream([],"note"));
  await assert.rejects(consolidateDream([fixture()],"é".repeat(501)),/UTF-8/);
  const wrong=fixture();wrong.finish.data.start_sha256="a".repeat(64);
  wrong.education_witness.finish_json=JSON.stringify(wrong.finish.data);wrong.finish.sha256=sha(wrong.education_witness.finish_json);
  await assert.rejects(consolidateDream([wrong],"note"),/not linked/);
});
test("re-sealing an invented interpretation classification or source projection cannot pass replay",async()=>{
  const raw=await consolidateDream([fixture()],"Human note.");
  for(const edit of [p=>p.body.promotion="fact",p=>p.body.sources[0].observation.outcome="qualified"]){
    const p=JSON.parse(raw);edit(p);p.sha256=sha(canonical([p.schema,p.body]));
    await assert.rejects(verifyDreamExperience(canonical(p),p.sha256),/projection/);
  }
  await assert.rejects(verifyDreamExperience(raw+"\n",JSON.parse(raw).sha256));
});
