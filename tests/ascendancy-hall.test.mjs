import test from "node:test";
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {exercise} from "../src/academy.mjs";
import {appendTranscript,examEvent,snapshotEvents,transcriptKey} from "../src/academy-transcript.mjs";
import {inspectHall} from "../src/ascendancy-hall.mjs";
import {MAX_AGE_DAYS} from "../src/ascendancy-passives.mjs";

const profile={name:"Agent 01",role:"brainc"},pin={name:"fixture:local",digest:"a".repeat(64)},asOf=1797000000000;
const uuid=n=>"00000000-0000-0000-0000-"+String(n).padStart(12,"0");
const seal=data=>{const raw=JSON.stringify(data);return [{data,sha256:createHash("sha256").update(raw).digest("hex")},raw];};
const config={stage:0,modules:[0,2]};
const memory=()=>{const m=new Map();return {getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v)};};
const review=(store,extra={})=>inspectHall({store,id:"office-c01",desk:1,profile,pin,inventoryConfirmed:true,asOf,...extra});
const path=(r,id)=>r.paths.find(p=>p.id===id);
async function exam(n,set,{guided=false,time=asOf-1000,reply,digest=pin.digest,plan=config}={}){
  const lab=await exercise(1,profile,plan,set), model=pin.name;
  const session_id=lab.code+"-"+(guided?"a":"b")+"000-0000-0000-"+String(n).padStart(12,"0");
  const source={job_id:uuid(n),session_id,model,outcome:"succeeded"};
  const [start,start_json]=seal({job_id:source.job_id,requested_unix_ms:asOf-5000,request:{session_id,model,role:lab.role,idea:lab.idea,
    mode:"automatic",output_tokens:2048,settings:{conversation:true,prior:[],digest,instructions:guided?lab.instructions:"",
      context:8192,temperature_tenths:0}}});
  const [finish,finish_json]=seal({start_sha256:start.sha256,
    admission:{schema:"phimada.admission.receipt.v1",job_id:source.job_id,lane:"ollama",outcome:source.outcome,cancel_requested:false,recorded_unix_ms:time},
    proposal:{model,role:lab.role,response:reply??lab.answer,observed_model_digest:digest,requested_tokens:2048,
      dispatch_authority:false,merge_authority:false,completion:"STOP_REPORTED",classification:"OLLAMA_RESPONSE_UNVERIFIED_PROPOSAL",
      runtime:{provider:"ollama_loopback",mode:"automatic",requested_context_tokens:8192}}});
  return examEvent(1,profile,plan,set,source,{start,finish,schema:"phimada.dream-desk.portable.v1",authority:"none",
    education_witness:{start_json,finish_json}});
}
async function seed(){
  const store=memory();
  const events=await snapshotEvents(store,1,profile,config,{events:[]});
  return {store,v:await appendTranscript(store,1,null,events)};
}
async function add(store,v,e,approved=true){
  let next=await appendTranscript(store,1,v.raw,[e]);
  if(approved)next=await appendTranscript(store,1,next.raw,[{kind:"milestone",target:next.data.events.at(-1).sha256,note:"Fixture review"}]);
  return next;
}
test("path prerequisites do not double-count shared worksheet receipts",async()=>{
  const {store,v}=await seed();
  let s=await add(store,v,await exam(1,1));
  s=await add(store,s,await exam(2,2));
  let architect=path(await review(store),"systems-architect");
  assert.deepEqual(architect.skills.map(n=>n.state),["Verified","Verified"]);
  assert.equal(architect.status,"Separate evidence needed");
  assert.equal(architect.evidence.length,0);
  for(const set of [1,2])s=await add(store,s,await exam(set+2,set,{plan:{stage:0,modules:[0]}}));
  const report=await review(store);
  architect=path(report,"systems-architect");
  assert.equal(architect.status,"Academy foundation verified");
  assert.equal(new Set(architect.evidence.map(e=>e.exam)).size,4);
  assert.equal(architect.professionalQualification,"not_established");
  assert.equal(report.authority,"none");
  const cold=memory();cold.setItem(transcriptKey(1),s.raw);
  assert.deepEqual(await review(cold),report);
  assert.equal(store.getItem(transcriptKey(1)),s.raw);
});
test("hybrid uses both skill families, and refuses withdrawn, stale and replaced evidence",async()=>{
  const {store,v}=await seed();
  let s=v;
  for(const set of [1,2])s=await add(store,s,await exam(set,set));
  for(const set of [1,2])s=await add(store,s,await exam(set+2,set,{plan:{stage:0,modules:[1,5]}}));
  const hybrid=extra=>review(store,extra).then(r=>path(r,"governed-architect"));
  const good=await hybrid({});
  assert.equal(good.status,"Academy foundation verified");
  assert.deepEqual(good.evidence.map(x=>x.skill),["scheduling","scheduling","verification","verification"]);
  assert.equal((await hybrid({pin:{...pin,digest:"b".repeat(64)}})).status,"Prerequisites missing");
  assert.equal((await hybrid({inventoryConfirmed:false})).status,"Model pin unconfirmed");
  assert.equal((await hybrid({asOf:asOf+MAX_AGE_DAYS*86400000})).status,"Prerequisites missing");
  s=await appendTranscript(store,1,s.raw,[{kind:"correction",target:s.data.events.at(-1).sha256,note:"Fixture withdrawal"}]);
  assert.equal((await hybrid({})).status,"Prerequisites missing");
  assert.equal((await review(store)).paths.find(p=>p.id==="formal-verifier").status,"Different starting class");
  await assert.rejects(review(store,{id:"office-c12"}),/Desk identity/);
  store.setItem(transcriptKey(1),s.raw.replace("fixture:local","tampered:tag"));
  await assert.rejects(review(store),/Invalid/);
});
