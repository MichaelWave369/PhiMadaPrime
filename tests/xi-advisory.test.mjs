import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {createHash} from "node:crypto";
import {exercise,defaults} from "../src/academy.mjs";
import {appendTranscript,examEvent,readTranscript,snapshotEvents} from "../src/academy-transcript.mjs";
import {commit,candidates} from "../src/aptitude.mjs";
import {prepareTest,prompt} from "../src/first-breath.mjs";
import {rosterKey} from "../src/staffing.mjs";
import {appendXiPlan,buildXiFormation,PLAN_KEY,snapshotXiRoster} from "../src/xi-formation.mjs";
import {reviewXiAdvisory} from "../src/xi-advisory.mjs";
const fixture=readFileSync(new URL("../src/fixtures/xi-addressing-v1.json",import.meta.url),"utf8");
const worker={name:"Agent 01",role:"brainc"},pinned={name:"fixture:local",digest:"a".repeat(64),bytes:1024},
  other={name:"challenger:local",digest:"b".repeat(64),bytes:1024};
const uuid=n=>"00000000-0000-0000-0000-"+String(n).padStart(12,"0");
const sealed=data=>{const raw=JSON.stringify(data);return [{data,sha256:createHash("sha256").update(raw).digest("hex")},raw];};
async function bundle(m,n,{aptitude=false,guided=false,outcome="succeeded",reply}={}){
  const t=aptitude?await prepareTest(1,worker,m,true):null,lab=t?null:await exercise(1,worker,defaults(1),1);
  const role=worker.role,job_id=uuid(n),session_id=t?t.session:lab.code+"-"+(guided?"a":"b")+"000-0000-0000-"+String(n).padStart(12,"0");
  const source={job_id,session_id,model:m.name,outcome};
  const [start,start_json]=sealed({job_id,requested_unix_ms:n,request:{role,session_id,model:m.name,
    idea:t?prompt(t):lab.idea,mode:"automatic",output_tokens:2048,settings:{conversation:true,prior:[],digest:m.digest,
    instructions:guided?lab.instructions:"",context:8192,temperature_tenths:0}}});
  const [finish,finish_json]=sealed({start_sha256:start.sha256,
    admission:{schema:"phimada.admission.receipt.v1",lane:"ollama",job_id,outcome,cancel_requested:false},
    proposal:outcome==="succeeded"?{role,model:m.name,response:reply??(lab?.answer||"Private answer body"),
      observed_model_digest:m.digest,completion:"STOP_REPORTED",requested_tokens:2048,dispatch_authority:false,merge_authority:false,
      classification:"OLLAMA_RESPONSE_UNVERIFIED_PROPOSAL",runtime:{provider:"ollama_loopback",mode:"automatic",requested_context_tokens:8192}}:null});
  return {source,bundle:{start,finish,schema:"phimada.dream-desk.portable.v1",authority:"none",education_witness:{start_json,finish_json}}};
}
async function setup(){
  const map=new Map(),store={getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v)};
  const tags=[pinned,other],profiles=Array.from({length:12},(_,i)=>({name:"Agent "+String(i+1).padStart(2,"0"),role:"brainc"}));
  const empty=profiles.map(()=>({pin:null,locked:false})),saved={revision:1,current:empty.map((d,i)=>i?d:{pin:pinned,locked:true}),previous:empty};
  store.setItem(rosterKey,JSON.stringify(saved));
  const snap=await snapshotXiRoster(profiles,saved,tags);
  const plan=await buildXiFormation(fixture,snap,{mode:"individual",row:1,ids:["desk:01"]});
  await appendXiPlan({store,expected:null,plan,fresh:plan,fixtureRaw:fixture,active:()=>true});
  const receipts=await Promise.all(tags.map((m,i)=>bundle(m,i+10,{aptitude:true})));
  const history=receipts.map(x=>x.source),calls=[];
  const recover=async id=>receipts.find(r=>r.source.job_id===id).bundle;
  const invoke=async(cmd,args)=>{
    calls.push(cmd);
    if(cmd==="native_local_models")return structuredClone(tags);
    if(cmd==="dream_sessions")return structuredClone(history);
    if(cmd==="dream_recover")return recover(args.jobId);
    throw Error("Unexpected IPC "+cmd);
  };
  const args={store,invoke,fixture,plansRaw:store.getItem(PLAN_KEY),formationPin:plan.sha256,slotId:"desk:01",challenger:other,set:1};
  const scoring=async marks=>commit(await candidates(1,worker,tags,history,recover),marks,store);
  return {tags,map,store,saved,history,args,calls,scoring};
}
test("XI06 reuses exact Right Fit gate and reports separate current Academy evidence without leaking responses or writing",async()=>{
  const {args,map,store,scoring}=await setup();
  await scoring([[1,1,1,1],[2,2,1,1]]);
  const first=await readTranscript(store,1);
  const snap=await appendTranscript(store,1,first.raw,await snapshotEvents(store,1,worker,defaults(1),first.data));
  const a=await bundle(pinned,1),b=await bundle(other,2,{guided:true});
  const events=await Promise.all([a,b].map(x=>examEvent(1,worker,defaults(1),1,x.source,x.bundle)));
  const final=await appendTranscript(store,1,snap.raw,events);
  const original=new Map(map),r=await reviewXiAdvisory(args);
  assert.deepEqual(r.aptitude.suggestion,{name:other.name,digest:other.digest});
  assert.equal(r.aptitude.state,"manual_review_candidate");
  assert.equal(r.academy.models[0].state,"retained_baseline_exact");
  assert.equal(r.academy.models[1].state,"no_active_baseline_exact");
  assert.equal(r.authority,"none");assert.equal(r.dispatch,"not_attempted");
  assert(!JSON.stringify(r).includes("Private answer body"));
  assert.deepEqual(map,original);
  await appendTranscript(store,1,final.raw,[{kind:"correction",target:final.data.events.at(-2).sha256,note:"Withdraw this observation."}]);
  const corrected=await reviewXiAdvisory(args);
  assert.equal(corrected.academy.models[0].state,"no_active_baseline_exact");
  assert.equal(corrected.academy.models[0].results[0].withdrawn,true);
  assert.deepEqual(corrected.aptitude,r.aptitude);
});
test("XI06 First Breath, absent scores, later failed receipt and close pair never yield recommendations",async()=>{
  const {args,history,calls,scoring}=await setup();
  const original=history.splice(0);
  history.push(...original.map(h=>({...h,session_id:h.session_id.replace(/^fa12/,"fb11")})));
  assert.equal((await reviewXiAdvisory(args)).aptitude.state,"missing_aptitude_pair");
  assert(!calls.includes("dream_recover"));
  history.splice(0,history.length,...original);
  assert.equal((await reviewXiAdvisory(args)).aptitude.state,"blind_scoring_required");
  await scoring([[1,1,1,1],[2,1,1,1]]);
  assert.equal((await reviewXiAdvisory(args)).aptitude.state,"right_fit_hold");
  history.unshift({...history[0],session_id:"fa1201"+uuid(44).slice(6),job_id:uuid(44),outcome:"failed"});
  assert.equal((await reviewXiAdvisory(args)).aptitude.state,"aptitude_evidence_unconfirmed");
});
test("XI06 refuses substitution, stale roster/profile, tag ambiguity and concurrent evidence edits",async()=>{
  const {args,tags,store,saved,history}=await setup();
  await assert.rejects(reviewXiAdvisory({...args,slotId:"desk:02"}),/no pinned model/);
  await assert.rejects(reviewXiAdvisory({...args,challenger:pinned}),/distinct/);
  tags.push({...other,digest:"f".repeat(64)});
  await assert.rejects(reviewXiAdvisory(args),/ambiguous/);
  tags.pop();
  tags[1]={...other,digest:"f".repeat(64)};
  await assert.rejects(reviewXiAdvisory(args),/digests changed/);
  tags[1]=other;
  let read=0;
  await assert.rejects(reviewXiAdvisory({...args,invoke:async(cmd,a)=>{
    if(cmd==="dream_sessions"&&++read===2)return history.slice(1);
    return args.invoke(cmd,a);
  }}),/changed/);
  await assert.rejects(reviewXiAdvisory({...args,active:()=>false}),/changed/);
  store.setItem("phimada.desk-worker.v1.1",JSON.stringify({...worker,name:"Different"}));
  await assert.rejects(reviewXiAdvisory(args),/changed/);
  store.setItem("phimada.desk-worker.v1.1",JSON.stringify(worker));
  store.setItem(rosterKey,JSON.stringify({...saved,revision:2}));
  await assert.rejects(reviewXiAdvisory(args),/changed/);
});
