import {test} from "node:test";
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {canonical} from "../src/academy-transcript.mjs";
import {identity} from "../src/first-breath.mjs";
import {practiceItems} from "../src/academy.mjs";
import {createTransferExam,inspectTransferExam,transferPrompt,captureTransfer,gradeTransfer,matchDesk} from "../src/academy-transfer.mjs";
const hash=s=>createHash("sha256").update(s).digest("hex");
const worker={name:"Agent 01",role:"brainc"};
const digest="b".repeat(64);
const spec={desk:1,role:worker.role,profile:await identity(1,worker),model:{name:"qwen3:4b",digest},
  config:{stage:0,modules:[0]},question:"A read takes 83 ms. Its phase overlaps the last 16 ms of a 44 ms scan. What is overall elapsed time in ms?"};
const pack=await createTransferExam(spec,"111");
const examPin=JSON.parse(pack.exam).sha256;
const exam=await inspectTransferExam(pack.exam,examPin);
function native(edit=()=>{}){
  const job_id="12345678-0000-0000-0000-000000000000";
  const start={job_id,request:{session_id:exam.body.id,idea:transferPrompt(exam.body),role:worker.role,model:spec.model.name,
    output_tokens:2048,mode:"automatic",settings:{context:8192,temperature_tenths:0,instructions:"",conversation:true,prior:[],digest}}};
  const finish={admission:{schema:"phimada.admission.receipt.v1",job_id,lane:"ollama",outcome:"succeeded",cancel_requested:false},
    proposal:{classification:"OLLAMA_RESPONSE_UNVERIFIED_PROPOSAL",response:"111",completion:"STOP_REPORTED",model:spec.model.name,
      role:worker.role,observed_model_digest:digest,requested_tokens:2048,dispatch_authority:false,merge_authority:false,
      runtime:{mode:"automatic",provider:"ollama_loopback",requested_context_tokens:8192}}};
  edit(start,finish);
  const start_json=JSON.stringify(start);
  finish.start_sha256=hash(start_json);
  const finish_json=JSON.stringify(finish);
  return {schema:"phimada.dream-desk.portable.v1",authority:"none",missing_finish:"If missing, no proposal or successful completion is asserted.",
    start:{schema:"phimada.dream-desk.history.v1",data:start,sha256:hash(start_json)},finish:{schema:"phimada.dream-desk.history.v1",data:finish,sha256:hash(finish_json)},education_witness:{start_json,finish_json}};
}
const grade=(raw,key=pack.key,pin=JSON.parse(raw).sha256)=>gradeTransfer(pack.exam,examPin,raw,pin,key).then(x=>JSON.parse(x).body);
test("exam carries only a salted commitment and refuses reused practice questions or other desks",async()=>{
  assert.equal(Object.hasOwn(exam.body,"expected"),false);
  assert.equal(exam.body.commitment.length,64);
  assert.notEqual(JSON.parse((await createTransferExam(spec,"111")).exam).body.commitment,exam.body.commitment);
  await matchDesk(exam.body,1,worker);
  await assert.rejects(matchDesk(exam.body,2,worker));
  await assert.rejects(matchDesk(exam.body,1,{...worker,name:"Replacement"}));
  await assert.rejects(createTransferExam({...spec,question:practiceItems(spec.config,1)[0][0]},"111"),/public practice/);
  await assert.rejects(inspectTransferExam(pack.exam+"\n",examPin));
  await assert.rejects(inspectTransferExam(pack.exam,"a".repeat(64)));
});
test("pinned native witnesses replay exactly; a correct answer earns no qualification",async()=>{
  const sub=await captureTransfer(exam,native());
  assert.deepEqual(await grade(sub),await grade(sub));
  const score=await grade(sub);
  assert.equal(score.result,"exact_on_this_exam");
  assert.equal(score.qualification,"none");
  const badKey=JSON.parse(pack.key);badKey.expected="222";
  await assert.rejects(grade(sub,canonical(badKey)),/commitment/);
  await assert.rejects(grade(sub,pack.key,"d".repeat(64)));
});
test("edited prompt, guidance, prior context and substitution fail even if native receipt is internally consistent",async()=>{
  for(const f of [
    s=>s.request.idea+=" ",
    s=>s.request.settings.instructions="help",
    s=>s.request.settings.prior=[{}],
    s=>s.request.settings.digest="a".repeat(64),
    s=>s.request.session_id="92345678-0000-0000-0000-000000000000",
    (_s,f)=>f.proposal.observed_model_digest="a".repeat(64),
    (_s,f)=>f.proposal.merge_authority=true
  ])await assert.rejects(captureTransfer(exam,native(f)));
});
test("raw witness mutation fails; wrong answers, caps and interruptions remain distinct",async()=>{
  const mutated=native();mutated.finish.data.proposal.response="17";
  await assert.rejects(captureTransfer(exam,mutated),/witness/);
  for(const [edit,want] of [
    [(_s,f)=>f.proposal.response="112","mismatch"],
    [(_s,f)=>f.proposal.completion="TOKEN_LIMIT_REACHED","not_gradable"],
    [(_s,f)=>{f.admission.outcome="timed_out";f.proposal=null;},"not_gradable"]
  ])assert.equal((await grade(await captureTransfer(exam,native(edit)))).result,want);
  const stopped=native();stopped.finish=null;stopped.education_witness.finish_json=null;
  assert.equal((await grade(await captureTransfer(exam,stopped))).observedStatus,"interrupted_unconfirmed");
});
test("resigned submissions cannot replace a separately pinned export or attach to a different exam",async()=>{
  const raw=await captureTransfer(exam,native());
  const packet=JSON.parse(raw);
  packet.body.examSha256="a".repeat(64);
  packet.sha256=hash(canonical([packet.schema,packet.body]));
  await assert.rejects(grade(canonical(packet),pack.key,JSON.parse(raw).sha256),/supplied digest/);
  await assert.rejects(grade(canonical(packet)),/does not belong/);
});
