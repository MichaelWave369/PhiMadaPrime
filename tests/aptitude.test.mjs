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

import {preview,apply,propose,readRoster,deskDefault,rosterKey} from "../src/staffing.mjs";
async function office(){
  const {a,b,history,read}=await setup();
  const data=new Map(),store={getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v)};
  const tags=[model,other,{...model,name:"qwen3:4b",digest:"c".repeat(64)}];
  const invoke=async(cmd,args)=>{
    if(cmd==="native_staffing_inventory")return tags.map(m=>({...m,compatible:m.name!=="gemma3:1b"}));
    if(cmd==="native_local_models")return structuredClone(tags);
    if(cmd==="dream_sessions")return structuredClone(history);
    if(cmd==="dream_recover")return args.jobId===a.summary.job_id?a.bundle:b.bundle;
    throw Error("Unexpected command "+cmd);
  };
  return {tags,history,read,data,env:{invoke,store,readProfile:()=>worker}};
}
test("Preview is read-only, including empty inventory, no scores and First Breath",async()=>{
  const {tags,env,data,history}=await office();
  history.unshift({session_id:"fb1101",model:model.name});
  tags.push({...model,name:"gemma3:1b"});
  const p=await preview(env);
  assert.equal(p.history.length,2);
  assert.equal(p.models.length,3);
  assert.equal(p.desks[0].reason,"Blind scoring required");
  assert.ok(p.desks.every(d=>!d.next.pin));
  tags.length=0;
  assert.ok((await preview(env,{defaults:true})).desks.every(d=>!d.next.pin));
  assert.equal(data.size,0);
});
test("Aptitude precedes defaults, locks and overrides persist, rollback is one replacement",async()=>{
  const {env,data,read}=await office();
  commit(await read(),[[2,2,1,1],[1,1,1,1]],env.store);
  const initial=new Map(data);
  const p=await preview(env,{defaults:true,edits:{1:{locked:true},2:{override:{name:other.name,digest:other.digest}}}});
  assert.deepEqual(data,initial);
  assert.equal(p.desks[0].next.pin.name,model.name);
  assert.equal(p.desks[1].next.pin,null);
  assert.equal(p.desks[2].next.pin.name,other.name);
  assert.ok(p.desks.slice(3).every(d=>d.next.pin.name==="qwen3:4b"&&d.reason.includes("Untested")));
  await apply(env,p);
  const reboot={...env,store:{...env.store}};
  assert.equal(deskDefault(reboot.store,"01").digest,model.digest);
  assert.deepEqual(readRoster(reboot.store).current,p.desks.map(d=>d.next));
  assert.equal((await preview(reboot,{defaults:true})).desks[1].next.pin,null);
  assert.deepEqual(new Map([...data].filter(([k])=>k!==rosterKey)),initial);
  await assert.rejects(apply(env,p),/changed/);
  await apply(reboot,await preview(reboot,{rollback:true}));
  assert.deepEqual(readRoster(env.store).current,p.saved.current);
});
test("Interrupted save, stale scores, forged plan and digest drift preserve entire prior roster",async()=>{
  const {env,tags,data,read}=await office();
  await apply(env,await preview(env,{defaults:true}));
  const p=await preview(env);
  const edit=propose(p,{edits:{0:{clear:true}}});
  const before=new Map(data);
  await assert.rejects(apply({...env,store:{...env.store,setItem(){throw Error("quota");}}},edit),/quota/);
  const forged=structuredClone(edit);
  forged.desks[3].next.pin=null;
  await assert.rejects(apply(env,forged),/changed/);
  tags[2]={...tags[2],digest:"f".repeat(64)};
  await assert.rejects(apply(env,edit),/changed/);
  assert.deepEqual(data,before);
  tags[2]={...tags[2],digest:"c".repeat(64)};
  commit(await read(),[[2,2,2,2],[1,1,1,1]],env.store);
  await assert.rejects(apply(env,edit),/changed/);
  assert.equal(data.get(rosterKey),before.get(rosterKey));
});
test("A score arriving during final tag verification invalidates apply",async()=>{
  const {env,read,data}=await office(),rows=await read();
  const plan=await preview(env,{defaults:true});
  await assert.rejects(apply({...env,invoke:(cmd,args)=>{
    if(cmd==="native_local_models")commit(rows,[[2,2,2,2],[1,1,1,1]],env.store);
    return env.invoke(cmd,args);
  }},plan),/changed/);
  assert.ok(!data.has(rosterKey));
});
