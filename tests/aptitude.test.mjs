import test from "node:test";
import assert from "node:assert/strict";
import {prepareTest,prompt,assess,dashboard} from "../src/first-breath.mjs";
const worker={name:"Sample worker",role:"gaia"},model={name:"fixture",bytes:1024,digest:"a".repeat(64)};
async function fixture(desk=1,m=model){
  const t=await prepareTest(desk,worker,m,true);
  const role=t.role,digest=t.digest,job_id="job-"+m.name;
  const request={role,session_id:t.session,model:t.model,idea:prompt(t),mode:"automatic",output_tokens:2048,
    settings:{prior:[],conversation:true,context:8192,temperature_tenths:0,instructions:"",digest}};
  const proposal={role,model:t.model,observed_model_digest:digest,completion:"STOP_REPORTED",requested_tokens:2048,
    dispatch_authority:false,merge_authority:false,classification:"OLLAMA_RESPONSE_UNVERIFIED_PROPOSAL",
    runtime:{provider:"ollama_loopback",mode:"automatic",requested_context_tokens:8192},
    response:"private example"};
  const summary={job_id,session_id:t.session,outcome:"succeeded",model:t.model};
  const bundle={schema:"phimada.dream-desk.portable.v1",authority:"none",start:{sha256:digest,data:{request,job_id}},
    finish:{sha256:t.digest,data:{start_sha256:digest,proposal,admission:{job_id,outcome:"succeeded",lane:"ollama",cancel_requested:false}}}};
  return {t,summary,bundle,proposal,request};
}
import {candidates,commit,locked,score} from "../src/aptitude.mjs";
import exams from "../src/aptitude.json" with {type:"json"};
const other={...model,name:"second",digest:"d".repeat(64)};
test("Twelve matching prompts omit rubric and isolate First Breath",async()=>{
  assert.equal(new Set(exams.map(e=>e[0])).size,12);
  for(let d=1;d<=12;d++){
    const a=await fixture(d),b=await fixture(d,other);
    assert.equal(prompt(a.t),prompt(b.t));
    assert.notEqual(a.t.session,b.t.session);
    assert.equal(exams[d-1].length,5);
    assert.ok(prompt(a.t).includes(exams[d-1][0]));
    for(const c of exams[d-1].slice(1))assert.ok(!prompt(a.t).includes(c));
    assert.throws(()=>assess(a.t,a.summary,a.bundle));
  }
});
async function setup(){
  const a=await fixture(),b=await fixture(1,other);
  const history=[a.summary,b.summary];
  const read=(w=worker,m=other)=>candidates(1,w,[model,m],history,id=>id===a.summary.job_id?a.bundle:b.bundle);
  return {a,b,history,read};
}
test("Reject stale, aliased, contaminated, duplicate and failed attempts",async()=>{
  const {a,b,history,read}=await setup();
  await assert.rejects(read({...worker,name:"changed"}));
  await assert.rejects(read(worker,{...other,digest:model.digest}));
  history.unshift({...a.summary,session_id:"fa1201new",outcome:"failed"});
  await assert.rejects(read());
  history.shift();
  b.request.settings.prior.push("other");
  await assert.rejects(read());
  b.request.settings.prior=[];
  b.bundle.finish.sha256=a.bundle.finish.sha256;
  await assert.rejects(read());
});
test("Complete scores persist in reveal order without answer text and refuse inconsistent totals",async()=>{
  const {read}=await setup(),rows=await read();
  let value=null;
  const store={getItem:()=>value,setItem:(_,x)=>value=x};
  for(const invalid of [Array(4),[null,1,2,0],[3,0,0,1],["1",1,1,1]])assert.throws(()=>score(rows,[invalid,[0,0,0,0]]));
  const marks=[[2,2,2,2],[0,2,1,0]];
  const result=commit(rows,marks,store);
  assert.deepEqual(result.map(r=>[r.points,r.strengths.length,r.gaps.length]),[[8,4,0],[3,1,3]]);
  assert.ok(!value.includes("private example"));
  assert.deepEqual(locked(rows.reverse(),store),result);
  assert.throws(()=>commit(rows,marks,store));
  value=value.replace('"points":8','"points":0');
  assert.throws(()=>locked(rows,store));
});

import {recommend,roster} from "../src/right-fit.mjs";
test("Right Fit holds close, low or incomplete answers in either order",()=>{
  const row=(...points)=>({model:"candidate",points:points.reduce((a,b)=>a+b),criteria:points.map(points=>({points}))});
  const six=row(2,2,1,1),four=row(1,1,1,1);
  assert.equal(recommend([four,six]).suggestion,"candidate");
  for(const pair of [[six,six],[six,row(2,1,1,1)],[row(2,2,2,0),four],[row(2,1,1,1),row(0,0,0,0)]]){
    assert.equal(recommend(pair).suggestion,undefined);
  }
});
test("Roster replays current receipts, excludes private replies and never falls back",async()=>{
  const {a,b,history,read}=await setup(),models=[model,other];
  let value=null;
  const store={getItem:()=>value,setItem:(_,x)=>value=x};
  const review=(inventory=models)=>roster(models,inventory,()=>worker,history,id=>id===a.summary.job_id?a.bundle:b.bundle,store);
  await assert.rejects(review([model]));
  assert.equal((await review()).desks[0].reason,"Blind scoring required");
  commit(await read(),[[2,2,2,2],[1,1,1,1]],store);
  const report=await review();
  assert.equal(report.desks.length,12);
  assert.deepEqual(report.desks.filter(d=>d.suggestion).map(d=>d.suggestion),[model.name]);
  assert.equal(report.authority,"none");
  assert.ok(!JSON.stringify(report).includes("private example"));
  const valid=value;
  value="bad";
  assert.ok(!(await review()).desks[0].suggestion);
  value=valid;
  history.unshift({...a.summary,session_id:"fa1201later",outcome:"failed"});
  assert.ok(!(await review()).desks[0].suggestion);
});
