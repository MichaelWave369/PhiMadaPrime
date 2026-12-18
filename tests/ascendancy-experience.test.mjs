import test from "node:test";
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {exercise} from "../src/academy.mjs";
import {appendTranscript,examEvent,snapshotEvents,transcriptKey} from "../src/academy-transcript.mjs";
import {inspectExperience} from "../src/ascendancy-experience.mjs";

const profile={name:"Agent 01",role:"brainc"},pin={name:"fixture:local",digest:"a".repeat(64)},asOf=1797000000000;
const uuid=n=>"00000000-0000-0000-0000-"+String(n).padStart(12,"0");
const seal=data=>{const raw=JSON.stringify(data);return [{data,sha256:createHash("sha256").update(raw).digest("hex")},raw];};
const config={stage:0,modules:[0,2]};
const memory=()=>{const m=new Map();return {getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v)};};
const review=(store,extra={})=>inspectExperience({store,id:"office-c01",desk:1,...extra});
async function exam(n,set,{guided=false,time=asOf-1000,reply,digest=pin.digest}={}){
  const lab=await exercise(1,profile,config,set), model=pin.name;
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
  return examEvent(1,profile,config,set,source,{start,finish,schema:"phimada.dream-desk.portable.v1",authority:"none",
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
test("only reviewed exact baseline earns one historical event, not one per course",async()=>{
  const {store,v}=await seed();
  let s=await add(store,v,await exam(1,1,{guided:true}),false);
  s=await add(store,s,await exam(2,1,{reply:"wrong"}),false);
  s=await add(store,s,await exam(3,1),false);
  assert.equal((await review(store)).recorded,0);
  const e=await exam(4,2);
  s=await add(store,s,e);
  const history=await review(store);
  assert.equal(history.recorded,1);
  assert.equal(history.withdrawn,0);
  assert.equal(history.authority,"none");
  assert.equal(history.events[0].eventId,"academy-workbook-v1:office-c01:"+e.bundle.finish.sha256);
  assert.equal(history.events[0].courses.length,2);
  assert.deepEqual(history.events[0].model,pin);
  await assert.rejects(appendTranscript(store,1,s.raw,[e]));
  await assert.rejects(appendTranscript(store,1,s.raw,[s.data.events.at(-1).event]));
  assert.equal(store.getItem(transcriptKey(1)),s.raw);
  const cold=memory();cold.setItem(transcriptKey(1),s.raw);
  assert.deepEqual(await review(cold),history);
  const renamed={...profile,name:"New desk name"};
  const updated=await snapshotEvents(store,1,renamed,config,s.data);
  await appendTranscript(store,1,s.raw,updated);
  assert.deepEqual((await review(store)).events,history.events);
});
test("withdrawal of a review or its underlying exam retains event identity and evidence",async()=>{
  for(const target of ["exam","milestone"]){
    const {store,v}=await seed();
    const s=await add(store,v,await exam(1,1));
    const [old]=(await review(store)).events;
    await appendTranscript(store,1,s.raw,[{kind:"correction",target:old[target],note:"Fixture withdrawal"}]);
    const history=await review(store);
    assert.equal(history.recorded,0);
    assert.equal(history.withdrawn,1);
    assert.equal(history.events[0].eventId,old.eventId);
    assert.equal(history.events[0].receipt,old.receipt);
    assert.equal(history.events[0].corrections[0].target,target);
  }
});
test("corrupt, wrong-desk and changed-during-validation transcripts fail closed",async()=>{
  const {store,v}=await seed();
  const s=await add(store,v,await exam(1,1));
  await assert.rejects(review(store,{id:"office-c02"}),/identity/);
  await assert.rejects(review(store,{desk:undefined}),/identity/);
  let reads=0;
  await assert.rejects(review({getItem:()=>++reads===1?s.raw:null}),/changed/);
  store.setItem(transcriptKey(1),s.raw.replace("fixture:local","different:tag"));
  await assert.rejects(review(store),/Invalid/);
  store.setItem(transcriptKey(2),s.raw);
  await assert.rejects(review(store,{id:"office-c02",desk:2}),/Invalid/);
});
