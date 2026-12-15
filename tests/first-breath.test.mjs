import test from "node:test";
import assert from "node:assert/strict";
import {prepareTest,prompt,assess,dashboard,reviewPreview} from "../src/first-breath.mjs";
const worker={name:"Sample worker",role:"gaia"},model={name:"fixture",bytes:1024,digest:"a".repeat(64)};
async function fixture(desk=1){
  const t=await prepareTest(desk,worker,model);
  const role=t.role,digest=t.digest,job_id="job-"+desk;
  const request={role,session_id:t.session,model:t.model,idea:prompt(t),mode:"automatic",output_tokens:2048,
    settings:{prior:[],conversation:true,context:8192,temperature_tenths:0,instructions:"",digest}};
  const proposal={role,model:t.model,observed_model_digest:digest,completion:"STOP_REPORTED",requested_tokens:2048,
    dispatch_authority:false,merge_authority:false,classification:"OLLAMA_RESPONSE_UNVERIFIED_PROPOSAL",
    runtime:{provider:"ollama_loopback",mode:"automatic",requested_context_tokens:8192},
    response:"FB-"+t.session+" "+[10,12,75,3,4,8,24,6,5,7,107,0][desk-1]};
  const summary={job_id,session_id:t.session,outcome:"succeeded",model:t.model};
  const bundle={schema:"phimada.dream-desk.portable.v1",authority:"none",start:{sha256:digest,data:{request,job_id}},
    finish:{sha256:"b".repeat(64),data:{start_sha256:digest,proposal,admission:{job_id,outcome:"succeeded",lane:"ollama",cancel_requested:false}}}};
  return {t,summary,bundle,proposal,request};
}
test("twelve distinct challenges and matching synthetic receipts",async()=>{
  const sessions=new Set();
  for(let i=1;i<=12;i++){
    const {t,summary,bundle}=await fixture(i);
    assert.ok(!prompt(t).includes(worker.name));
    assert.equal(assess(t,summary,bundle).status,"Exact response");
    sessions.add(t.session);
  }
  assert.equal(sessions.size,12);
});
test("wrong answer and foreign session marker stay distinct",async()=>{
  const {t,summary,bundle,proposal}=await fixture();
  proposal.response+="0";
  assert.equal(assess(t,summary,bundle).status,"Answer or format mismatch");
  proposal.response+=" FB-foreign";
  assert.equal(assess(t,summary,bundle).status,"Marker mismatch");
});
test("context, model, authority, approval and role drift fail closed",async()=>{
  for(const change of [f=>f.request.settings.prior.push("other"),f=>f.request.settings.instructions="other",
    f=>f.proposal.observed_model_digest="b".repeat(64),f=>f.proposal.merge_authority=true,
    f=>f.bundle.finish.data.admission.cancel_requested=true,f=>f.request.role="other",f=>f.proposal.completion="TOKEN_LIMIT_REACHED"]){
    const f=await fixture();change(f);assert.throws(()=>assess(f.t,f.summary,f.bundle));
  }
});
test("no reuse, stale profile credit or fallback to an older success",async()=>{
  const {summary,bundle}=await fixture();
  for(const [p,h] of [[worker,[summary,summary]],[{...worker,name:"Renamed"},[summary]],[worker,[{...summary,outcome:"failed",session_id:"fb1101-other"},summary]]]){
    const [result]=await dashboard([p],model,h,async()=>bundle);
    assert.equal(result.status,"Recheck history");
  }
});

test("approval requires this model, session and a consistent native preview",async()=>{
  const t=await prepareTest(1,worker,model);
  const result={schema:"phimada.first-breath.preview.v1",session:t.session,
    model:t.model,digest:t.digest,authority:"none",free_slots:1,
    sample:{available:16*2**30,total:32*2**30,required:model.bytes+6*2**30,gpu:null,hold:null}};
  assert.deepEqual(reviewPreview(t,result),{test:t,sample:result.sample,slots:1});
  for(const bad of [{authority:"run"},{schema:"wrong"},{model:"another"},{digest:"f".repeat(64)},
    {session:"old"},{free_slots:65},{free_slots:0},{free_slots:1.5},{sample:null}]){
    assert.throws(()=>reviewPreview(t,{...result,...bad}));
  }
  for(const bad of [{hold:"low"},{available:0},{available:2**36},{required:-1},
    {total:NaN},{gpu:[12,9]},{gpu:[1]},{gpu:[null,5]}]){
    assert.throws(()=>reviewPreview(t,{...result,sample:{...result.sample,...bad}}));
  }
});
