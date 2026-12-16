import test from "node:test";
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {defaults,exercise,savePlan,key} from "../src/academy.mjs";
import {appendTranscript,canonical,examEvent,parseTranscript,readTranscript,
  restoreTranscript,snapshotEvents,transcriptKey} from "../src/academy-transcript.mjs";

const profile={name:"Agent 01",role:"brainc"}, plan=defaults(1);
const shift={name:"First Scientist",role:"gaia"};
const memory=()=>{const m=new Map();return {getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v)};};
const uuid=n=>"00000000-0000-0000-0000-"+String(n).padStart(12,"0");
const seal=data=>{const raw=JSON.stringify(data);
  return [{data,sha256:createHash("sha256").update(raw).digest("hex")},raw];};
async function fixture(n=1,{guided=false,char="a",outcome="succeeded",reply=null}={}){
  const lab=await exercise(1,profile,plan,1),model="demo:local",digest=char.repeat(64);
  const session_id=lab.code+"-"+(guided?"a":"b")+"000-0000-0000-"+String(n).padStart(12,"0");
  const source={job_id:uuid(n),session_id,model,outcome};
  const [start,start_json]=seal({job_id:source.job_id,requested_unix_ms:n,request:{
    session_id,model,role:lab.role,idea:lab.idea,mode:"automatic",output_tokens:2048,
    settings:{conversation:true,prior:[],digest,instructions:guided?lab.instructions:"",context:8192,temperature_tenths:0}}});
  const [finish,finish_json]=outcome==="interrupted_unconfirmed"?[null,null]:seal({
    start_sha256:start.sha256,
    admission:{schema:"phimada.admission.receipt.v1",job_id:source.job_id,lane:"ollama",outcome,cancel_requested:false},
    proposal:outcome==="succeeded"?{model,role:lab.role,response:reply??lab.answer,observed_model_digest:digest,
      requested_tokens:2048,dispatch_authority:false,merge_authority:false,completion:"STOP_REPORTED",
      classification:"OLLAMA_RESPONSE_UNVERIFIED_PROPOSAL",
      runtime:{provider:"ollama_loopback",mode:"automatic",requested_context_tokens:8192}}:null});
  const bundle={start,finish,schema:"phimada.dream-desk.portable.v1",authority:"none",education_witness:{start_json,finish_json}};
  return {source,bundle};
}
async function verified(n,options){
  const {source,bundle}=await fixture(n,options);
  return examEvent(1,profile,plan,1,source,bundle);
}
async function snapshot(store,desk=1,who=profile,config=plan){
  const v=await readTranscript(store,desk);
  return appendTranscript(store,desk,v.raw,await snapshotEvents(store,desk,who,config,v.data));
}
test("12 separate desk histories migrate existing plan without editing it",async()=>{
  const store=memory();
  const config={stage:2,modules:[3,1]};
  const saved=savePlan(store,1,null,config);
  const first=await snapshot(store,1,profile,config);
  assert.deepEqual(first.data.events.map(r=>r.event.origin),[undefined,"legacy-previous","legacy-current"]);
  assert.equal(store.getItem(key(1)),saved.raw);
  for(let desk=2;desk<=12;desk++){
    assert.equal((await readTranscript(store,desk)).raw,null);
    const v=await snapshot(store,desk);
    assert.equal(v.data.desk,desk);
    assert.notEqual(v.data.events[0].sha256,first.data.events[0].sha256);
  }
  const renamed=await snapshot(store,1,shift,config);
  assert.equal(renamed.data.events.at(-1).event.kind,"profile");
  assert.equal(renamed.data.events[0].event.profile.name,profile.name);
});

test("native digests can be recomputed; failure and guided results remain distinct after cold recovery",async()=>{
  const store=memory(),v=await snapshot(store);
  const recordings=await Promise.all([verified(1),verified(2,{guided:true,char:"b"}),verified(3,{outcome:"timed_out"}),
    verified(4,{outcome:"interrupted_unconfirmed"}),verified(5,{reply:"bad"})]);
  const committed=await appendTranscript(store,1,v.raw,recordings);
  const cold=memory();
  const recovered=await restoreTranscript(cold,1,null,committed.raw);
  assert.equal(recovered.raw,committed.raw);
  assert.deepEqual(recovered.data.events.slice(-5).map(r=>[r.event.arm,r.event.result]),
    [["baseline","exact"],["guided","exact"],["baseline","timed_out"],["baseline","interrupted_unconfirmed"],["baseline","mismatch"]]);
  assert.notEqual(recordings[0].model.digest,recordings[1].model.digest);
  const f=await fixture();
  f.bundle.finish.data.proposal.response="tampered";
  await assert.rejects(examEvent(1,profile,plan,1,f.source,f.bundle));
  const r=await fixture();r.source.model="substituted";
  await assert.rejects(examEvent(1,profile,plan,1,r.source,r.bundle));
});
test("stale, duplicate, corrupted, over-scope and divergent backups never replace the current transcript",async()=>{
  const store=memory(),v=await snapshot(store);
  const result=await verified(1),added=await appendTranscript(store,1,v.raw,[result]);
  await assert.rejects(appendTranscript(store,1,v.raw,[result]),/changed/);
  await assert.rejects(appendTranscript(store,1,added.raw,[result]));
  await assert.rejects(restoreTranscript(store,1,added.raw,v.raw),/older/);
  await assert.rejects(restoreTranscript(store,1,added.raw,added.raw),/duplicate/);
  await assert.rejects(restoreTranscript(memory(),2,null,added.raw));
  await assert.rejects(restoreTranscript(memory(),1,null,added.raw.replace("demo:local","other:model")));
  assert.throws(()=>parseTranscript(added.raw.replace('"desk":1','"desk":2,"desk":1')));
  const other=await snapshot(memory(),1,shift);
  await assert.rejects(restoreTranscript(memory(),1,null,canonical({...other.data,authority:"write"})));
  assert.equal(store.getItem(transcriptKey(1)),added.raw);
});
test("failed saves and canceled commits preserve previous bytes; rollback is an append-only correction",async()=>{
  const store=memory(),v=await snapshot(store),result=await verified(1);
  await assert.rejects(appendTranscript({getItem:store.getItem,setItem(){throw Error("quota");}},1,v.raw,[result]),/quota/);
  await assert.rejects(appendTranscript(store,1,v.raw,[result],()=>false),/closed/);
  assert.equal(store.getItem(transcriptKey(1)),v.raw);
  const a=await appendTranscript(store,1,v.raw,[result,await verified(2,{guided:true})]);
  const guided=a.data.events.at(-1).sha256,baseline=a.data.events.at(-2).sha256;
  await assert.rejects(appendTranscript(store,1,a.raw,[{kind:"milestone",target:guided,note:"Reviewed"}]));
  const b=await appendTranscript(store,1,a.raw,[{kind:"milestone",target:baseline,note:"Checked the raw answer"}]);
  const target=b.data.events.at(-1).sha256;
  const c=await appendTranscript(store,1,b.raw,[{kind:"correction",target,note:"Review withdrawn"}]);
  assert.deepEqual(c.data.events.slice(0,-1),b.data.events);
  await assert.rejects(appendTranscript(store,1,c.raw,[{kind:"correction",target,note:"duplicate"}]));
});
