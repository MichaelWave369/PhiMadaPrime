import test from "node:test";
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {exercise} from "../src/academy.mjs";
import {appendTranscript,examEvent,snapshotEvents,transcriptKey} from "../src/academy-transcript.mjs";
import {PASSIVES,MAX_AGE_DAYS,inspectPassives,orderPassives} from "../src/ascendancy-passives.mjs";

const profile={name:"Agent 01",role:"brainc"},pin={name:"fixture:local",digest:"a".repeat(64)},asOf=1797000000000;
const uuid=n=>"00000000-0000-0000-0000-"+String(n).padStart(12,"0");
const seal=data=>{const raw=JSON.stringify(data);return [{data,sha256:createHash("sha256").update(raw).digest("hex")},raw];};
const config={stage:0,modules:[0,2]};
const memory=()=>{const m=new Map();return {getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v)};};
const review=(store,extra={})=>inspectPassives({store,desk:1,profile,pin,inventoryConfirmed:true,asOf,...extra});
const node=(r,id)=>r.nodes.find(n=>n.id===id);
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
test("topological order rejects cycles, unknown dependencies and duplicate IDs",()=>{
  const nodes=orderPassives([...PASSIVES].reverse());
  for(const [i,n] of nodes.entries())for(const p of n.requires)assert.ok(nodes.findIndex(x=>x.id===p)<i);
  assert.throws(()=>orderPassives([{...PASSIVES[0],requires:["systems"]}]),/cycle/);
  assert.throws(()=>orderPassives([{...PASSIVES[0],requires:["other"]}]),/Unknown/);
  assert.throws(()=>orderPassives([PASSIVES[0],PASSIVES[0]]),/Invalid/);
});
test("only distinct matching, fresh, milestone-backed baseline worksheets count; prerequisites are checked",async()=>{
  const {store,v}=await seed();
  let s=await add(store,v,await exam(1,1,{guided:true}),false);
  assert.equal(node(await review(store),"systems").state,"In training");
  s=await add(store,s,await exam(2,1));
  s=await add(store,s,await exam(3,1));
  const first=await review(store);
  assert.equal(node(first,"systems").state,"Provisionally qualified");
  assert.equal(node(first,"systems").credit.length,1);
  assert.equal(node(first,"scheduling").state,"Locked");
  s=await add(store,s,await exam(4,2));
  const ready=await review(store);
  assert.equal(node(ready,"systems").state,"Verified");
  assert.equal(node(ready,"scheduling").state,"Verified");
  assert.equal(node(ready,"scheduling").historyCount,4);
  assert.equal(ready.authority,"none");
  const cold=memory();cold.setItem(transcriptKey(1),s.raw);
  assert.deepEqual(await review(cold),ready);
  assert.equal(store.getItem(transcriptKey(1)),s.raw);
});
test("replacement, stale or future dates, corrections, and newer mismatch never inherit old credit",async()=>{
  const {store,v}=await seed();
  let s=await add(store,v,await exam(1,1));
  s=await add(store,s,await exam(2,2));
  const expect=async opts=>assert.equal(node(await review(store,opts),"systems").state,"Requires requalification");
  await expect({pin:{...pin,digest:"b".repeat(64)}});
  await expect({inventoryConfirmed:false});
  await expect({profile:{...profile,name:"Renamed"}});
  await expect({asOf:asOf+MAX_AGE_DAYS*86400000});
  await expect({asOf:asOf-2000});
  s=await appendTranscript(store,1,s.raw,[{kind:"correction",target:s.data.events.at(-1).sha256,note:"Withdraw fixture"}]);
  assert.equal(node(await review(store),"systems").state,"Provisionally qualified");
  s=await add(store,s,await exam(3,1,{reply:"wrong"}),false);
  await expect({});
  assert.equal(node(await review(store),"systems").historyCount,3);
  const raw=store.getItem(transcriptKey(1));
  store.setItem(transcriptKey(1),raw.replace("fixture:local","changed:tag"));
  await assert.rejects(review(store));
});
