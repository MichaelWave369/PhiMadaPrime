import test from "node:test";
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {exercise} from "../src/academy.mjs";
import {appendTranscript,examEvent,snapshotEvents,transcriptKey} from "../src/academy-transcript.mjs";
import {MAX_AGE_DAYS} from "../src/ascendancy-passives.mjs";
import {inspectMissionFit} from "../src/ascendancy-mission.mjs";
import {ascKey} from "../src/ascendancy.mjs";
import {rosterKey} from "../src/staffing.mjs";

const profile={name:"Agent 01",role:"brainc"},pin={name:"fixture:local",digest:"a".repeat(64)},asOf=1797000000000;
const uuid=n=>"00000000-0000-0000-0000-"+String(n).padStart(12,"0");
const seal=data=>{const raw=JSON.stringify(data);return [{data,sha256:createHash("sha256").update(raw).digest("hex")},raw];};
const config={stage:0,modules:[1,5]};
const memory=()=>{const m=new Map();return {getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v)};};
const second={name:"fixture:standby",digest:"b".repeat(64)};
const inventory=[pin,second].map(x=>({...x,compatible:true,bytes:1024}));
const review=(store,extra={})=>inspectMissionFit({store,templateId:"evidence-review",inventory,
  readProfile:n=>n===1?profile:{name:"Agent "+n,role:"brainc"},asOf,...extra});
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
const cid="office-c01";
function character(store){
  const sets=[pin,second].map((p,i)=>({label:"Plan "+i,mainHand:{...p,kind:"ollama"},locked:false}));
  const state={active:1,sets};
  store.setItem(ascKey(cid),JSON.stringify({schema:1,id:cid,revision:1,state,previous:state,last:"save"}));
}
test("mission fit identifies exact reviewed standby evidence but never admits or activates it",async()=>{
  const {store,v}=await seed();
  let s=await add(store,v,await exam(1,1));
  s=await add(store,s,await exam(2,2));
  character(store);
  const before=store.getItem(ascKey(cid));
  const report=await review(store);
  assert.equal(report.rows.length,12);
  assert.equal(report.admission,"HOLD");
  assert.equal(report.authority,"none");
  assert.equal(report.resource.reservation,"none");
  assert.match(report.guardian,/required/);
  const [a,b]=report.rows[0].sets;
  assert.equal(a.active,false);
  assert.equal(a.state,"Worksheet match only");
  assert.equal(b.active,true);
  assert.equal(b.state,"Worksheet prerequisites missing");
  assert.equal(a.evidence.length,2);
  assert.ok(a.evidence.every(x=>x.receipts.length===2));
  assert.deepEqual(await review(store),report);
  assert.equal(store.getItem(ascKey(cid)),before);
  assert.equal(store.getItem(transcriptKey(1)),s.raw);
  store.setItem("phimada.desk-worker.v1.1","damaged profile");
  assert.equal((await review(store)).rows[0].hold,"Desk profile unreadable.");
});
test("missing, drifted, stale and locked models cannot become mission fits",async()=>{
  const {store,v}=await seed();
  let s=await add(store,v,await exam(1,1));
  s=await add(store,s,await exam(2,2));
  character(store);
  const check=extra=>review(store,extra).then(r=>r.rows[0].sets[0].state);
  assert.equal(await check({inventory:[second].map(x=>({...x,compatible:true}))}),"Advertised model pin not confirmed");
  assert.equal(await check({inventory:[{...pin,digest:"c".repeat(64),compatible:true}]}),"Advertised model pin not confirmed");
  assert.equal(await check({asOf:asOf+MAX_AGE_DAYS*86400000}),"Worksheet prerequisites missing");
  store.setItem(transcriptKey(1),s.raw.replace("fixture:local","modified:tag"));
  assert.equal(await check({}),"Academy evidence unavailable");
  const current=Array.from({length:12},(_,i)=>({locked:i===0,pin:i===0?second:null}));
  store.setItem(rosterKey,JSON.stringify({revision:1,current,previous:current}));
  assert.equal(await check({}),"Conflicts with locked staffing");
  await assert.rejects(review(store,{templateId:"invent-a-mission"}),/Invalid mission/);
  await assert.rejects(review(store,{inventory:[...inventory,...inventory]}),/ambiguous/);
});
test("changing an input mid-review withholds the entire snapshot",async()=>{
  const {store}=await seed();
  character(store);
  let count=0;
  const race={getItem:key=>key===ascKey(cid)&&++count>1?null:store.getItem(key)};
  await assert.rejects(review(race),/evidence changed/);
});
