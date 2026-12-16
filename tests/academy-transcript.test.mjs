import test from "node:test";
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {execFile} from "node:child_process";
import {mkdtemp,writeFile,rm} from "node:fs/promises";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {promisify} from "node:util";
import {identity} from "../src/first-breath.mjs";
import {exportFormation} from "../src/academy-formation.mjs";
import {buildEvolution,verifyEvolution} from "../src/academy-evolution.mjs";
import {reviewActivation} from "../src/academy-activation.mjs";
import {reviewContinuity} from "../src/academy-continuity.mjs";
import {defaults,exercise,savePlan,key} from "../src/academy.mjs";
import {appendTranscript,canonical,examEvent,parseTranscript,readTranscript,
  restoreTranscript,snapshotEvents,transcriptKey} from "../src/academy-transcript.mjs";

const profile={name:"Agent 01",role:"brainc"}, plan=defaults(1);
const shift={name:"First Scientist",role:"gaia"};
const memory=()=>{const m=new Map();return {getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v)};};
const uuid=n=>"00000000-0000-0000-0000-"+String(n).padStart(12,"0");
const seal=data=>{const raw=JSON.stringify(data);
  return [{data,sha256:createHash("sha256").update(raw).digest("hex")},raw];};
async function fixture(n=1,{guided=false,char="a",outcome="succeeded",reply=null,model="demo:local"}={}){
  const lab=await exercise(1,profile,plan,1),digest=char.repeat(64);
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

async function formationFor(store,model,options={}){
  const {data}=await readTranscript(store,1);
  const raw=await exportFormation({desk:1,role:profile.role,profile:await identity(1,profile),
    config:plan,moduleIds:[],transcriptHead:data.events.at(-1)?.sha256??null,transferVerdict:null,
    model:{name:"demo:local",digest:model.repeat(64)},...options});
  return {raw,pin:JSON.parse(raw).sha256};
}
const reviewPair=(before,after,transcriptRaw)=>reviewContinuity({beforeRaw:before.raw,beforePin:before.pin,
  afterRaw:after.raw,afterPin:after.pin,transcriptRaw});

test("replacement starts without inherited attempts, preserves and replays exact prior transcript prefix",async()=>{
  const store=memory(),v=await snapshot(store);
  const old=await appendTranscript(store,1,v.raw,[await verified(1),await verified(2,{guided:true})]);
  const prior=await formationFor(store,"a"),replacement=await formationFor(store,"b");
  const frozen=await reviewPair(prior,replacement,old.raw),report=JSON.parse(frozen).body;
  assert.equal(report.before.evidence.baselineExact,1);
  assert.equal(report.before.evidence.guidedExact,1);
  assert.equal(report.replacement.evidence.baselineExact,0);
  assert.equal(report.replacement.evidence.priorSnapshot,0);
  assert.equal(report.creditTransferred,false);
  assert.equal(report.qualification,"none");
  const cold=memory();
  const restored=await restoreTranscript(cold,1,null,old.raw);
  assert.equal(await reviewPair(prior,replacement,restored.raw),frozen);
  assert.equal(store.getItem(transcriptKey(1)),old.raw);
  const newRun=await appendTranscript(store,1,old.raw,[await verified(3,{char:"b"})]);
  const later=JSON.parse(await reviewPair(prior,replacement,newRun.raw)).body;
  assert.equal(later.replacement.evidence.addedSinceSnapshot,1);
  assert.equal(later.replacement.evidence.baselineExact,1);
  assert.equal(later.before.evidence.baselineExact,1);
  assert.equal(later.qualification,"none");
});
test("later corrections, separate curricula, and signer-free milestones stay distinct",async()=>{
  const store=memory(),first=await snapshot(store);
  const recorded=await appendTranscript(store,1,first.raw,[await verified(1),await verified(2,{char:"b",reply:"bad"})]);
  const old=await formationFor(store,"a"),newer=await formationFor(store,"b",{config:{stage:1,modules:[0]}});
  const oldExam=recorded.data.events.at(-2).sha256;
  const annotated=await appendTranscript(store,1,recorded.raw,[{kind:"milestone",target:oldExam,note:"Reviewed exact answer"}]);
  const fixed=await appendTranscript(store,1,annotated.raw,[{kind:"correction",target:oldExam,note:"Evidence withdrawn"}]);
  const before=JSON.parse(await reviewPair(old,newer,annotated.raw)).body;
  assert.equal(before.before.evidence.activeMilestones,1);
  assert.equal(before.replacement.evidence.incompatibleCurriculum,1);
  assert.equal(before.replacement.evidence.mismatch,0);
  assert.equal(before.changes.curriculum,true);
  const result=JSON.parse(await reviewPair(old,newer,fixed.raw)).body;
  assert.equal(result.before.evidence.activeMilestones,0);
  assert.equal(result.before.evidence.withdrawn,1);
  assert.equal(result.before.evidence.baselineExact,0);
  assert.deepEqual(fixed.data.events.slice(0,-1),annotated.data.events);
});
test("refuses tag-only substitutions, changed profile, stale archive, reverse snapshots and tampering",async()=>{
  const store=memory(),previous=await snapshot(store),early=await formationFor(store,"b");
  const latest=await appendTranscript(store,1,previous.raw,[await verified(1)]);
  const old=await formationFor(store,"a"),other=await formationFor(store,"b");
  await assert.rejects(reviewPair(old,early,latest.raw),/predates/);
  await assert.rejects(reviewPair(old,other,previous.raw),/not in this validated archive/);
  await assert.rejects(reviewPair(old,other,latest.raw.replace("demo:local","altered")),/evidence/);
  await assert.rejects(reviewPair({...old,pin:"f".repeat(64)},other,latest.raw),/digest/);
  await assert.rejects(reviewPair(old,await formationFor(store,"a",{model:{name:"renamed",digest:"a".repeat(64)}}),latest.raw),/different model digests/);
  await assert.rejects(reviewPair(old,await formationFor(store,"b",{transcriptHead:"d".repeat(64)}),latest.raw),/missing or predates/);
  await assert.rejects(reviewPair(old,await formationFor(store,"b",{profile:"e".repeat(64)}),latest.raw),/profile pins/);
  const changed=await snapshot(store,1,shift,plan);
  await assert.rejects(reviewPair(old,other,changed.raw),/stable desk profile/);
});

test("fresh-process verifier reproduces exact packet bytes and refuses an unmatching review pin",async()=>{
  const store=memory(),v=await snapshot(store),saved=await appendTranscript(store,1,v.raw,[await verified(1)]);
  const prior=await formationFor(store,"a"),replacement=await formationFor(store,"b");
  const raw=await reviewPair(prior,replacement,saved.raw),pin=JSON.parse(raw).sha256;
  const dir=await mkdtemp(join(tmpdir(),"academy-continuity-"));
  try{
    const [a,b,t]=["prior.phigenome","replacement.phigenome","archive.json"].map(n=>join(dir,n));
    await Promise.all([writeFile(a,prior.raw),writeFile(b,replacement.raw),writeFile(t,saved.raw)]);
    const run=expected=>promisify(execFile)(process.execPath,["scripts/academy-continuity.mjs",a,prior.pin,b,replacement.pin,t,expected]);
    assert.equal((await run(pin)).stdout,raw);
    await assert.rejects(run("0".repeat(64)),/Recomputed continuity digest differs/);
  }finally{await rm(dir,{recursive:true,force:true});}
});

const models=[{name:"demo:local",digest:"a".repeat(64)},{name:"challenger:local",digest:"b".repeat(64)}];
async function activationFixture(records){
  const store=memory(),v=await snapshot(store);
  const t=await appendTranscript(store,1,v.raw,await Promise.all(records));
  const a=await formationFor(store,"a");
  const b=await formationFor(store,"b",{model:models[1],moduleIds:["reasoningPreferences"],transferVerdict:"e".repeat(64)});
  const options={files:[a,b],desk:1,worker:profile,config:plan,set:1,transcriptRaw:t.raw,inventory:models};
  const run=async overrides=>JSON.parse(await reviewActivation({...options,...overrides}));
  return {store,t,options,run};
}
test("M08 only recommends the exact retained baseline; guided, module and verdict evidence cannot qualify",async()=>{
  const {options,run,store,t}=await activationFixture([verified(1),verified(2,{model:models[1].name,char:"b",guided:true})]);
  const r=await run();
  assert.equal(r.body.recommendation,options.files[0].pin);
  assert.equal(r.body.decision,"one_candidate_for_manual_review");
  assert.equal(r.body.genomeEffects,"not_tested");
  assert.equal(r.body.authority,"none");
  assert.equal(r.body.activation,"not_attempted");
  assert(!JSON.stringify(r).includes("response"));
  assert.deepEqual(await run({files:options.files.toReversed(),inventory:models.toReversed()}),r);
  assert.equal((await run({set:2})).body.decision,"insufficient_baseline_evidence");
  assert.equal(store.getItem(transcriptKey(1)),t.raw);
});
test("M08 abstains on a tie, conflicting or failed baselines, and withdrawn evidence",async()=>{
  const {run,store,t}=await activationFixture([verified(1),verified(2,{model:models[1].name,char:"b"})]);
  assert.equal((await run()).body.decision,"no_preference_equal_gate");
  const target=t.data.events.at(-1).sha256;
  const next=await appendTranscript(store,1,t.raw,[await verified(3,{outcome:"timed_out"}),
    {kind:"correction",target,note:"Withdraw this examination"}]);
  const reviewed=(await run({transcriptRaw:next.raw})).body;
  assert.equal(reviewed.decision,"insufficient_baseline_evidence");
  assert.equal(reviewed.candidates.find(x=>x.model.digest===models[1].digest).evidence[0].withdrawn,true);
  assert.equal(reviewed.candidates.find(x=>x.model.digest===models[0].digest).result,"baseline_inconsistent_or_incomplete");
});
test("M08 refuses missing, duplicate or changed model observations and missing manifest custody",async()=>{
  const {run,options,store}=await activationFixture([verified(1)]);
  for(const inventory of [[models[0]], [models[0],...models], [{...models[0],digest:"f".repeat(64)},models[1]]])
    assert.equal((await run({inventory})).body.decision,"candidate_pins_unconfirmed");
  await assert.rejects(run({inventory:[{...models[0],digest:null}]}),/inventory/);
  const untethered=await formationFor(store,"a",{transcriptHead:null});
  assert.equal((await run({files:[untethered,options.files[1]]})).body.decision,"candidate_pins_unconfirmed");
  await assert.rejects(run({files:[{...options.files[0],pin:"e".repeat(64)},options.files[1]]}),/digest/);
  await assert.rejects(run({transcriptRaw:options.transcriptRaw.replace("demo:local","renamed")}));
  await assert.rejects(run({config:{stage:1,modules:[0]}}),/curriculum/);
  const second=await snapshot(store,1,shift),third=await snapshot(store,1,profile);
  assert.notEqual(second.raw,third.raw);
  assert.equal((await run({transcriptRaw:third.raw})).body.decision,"candidate_pins_unconfirmed");
});
test("M08 report replays byte for byte in a fresh process with recorded inventory, but not a substituted pin",async()=>{
  const {options,run}=await activationFixture([verified(1)]);
  const report=await run(),raw=canonical(report);
  const dir=await mkdtemp(join(tmpdir(),"academy-activation-"));
  try{
    const [a,b,t,r]=["a.phigenome","b.phigenome","transcript.json","review.json"].map(n=>join(dir,n));
    await Promise.all([writeFile(a,options.files[0].raw),writeFile(b,options.files[1].raw),
      writeFile(t,options.transcriptRaw),writeFile(r,raw)]);
    const replay=pin=>promisify(execFile)(process.execPath,["scripts/verify-academy-activation.mjs",
      a,options.files[0].pin,b,options.files[1].pin,t,r,pin,profile.name]);
    assert.equal((await replay(report.sha256)).stdout,raw);
    await assert.rejects(replay("e".repeat(64)),/pin/);
  }finally{await rm(dir,{recursive:true,force:true});}
});

async function evolutionFixture(){
  const {options,run}=await activationFixture([verified(1)]);
  const activation=await run(),reviewRaw=canonical(activation),reviewPin=activation.sha256;
  return {
    sources:{files:options.files,transcriptRaw:options.transcriptRaw,reviewRaw,reviewPin,workerName:profile.name},
    spec:{control:options.files[0].pin,axis:"model",disposition:"retain_for_review",
      hypothesis:"Changing the model may affect the selected exercise.",
      acceptance:"Compare exact accuracy while holding the other settings fixed.",
      stop:"Stop after a digest change and retain the prior formation.",
      reason:"Ready for another reviewer, not authorized to run."}
  };
}
test("M09 changes exactly one descriptive axis and preserves the original control and evidence pins",async()=>{
  const {sources,spec}=await evolutionFixture();
  const compare=async axis=>JSON.parse(await buildEvolution(sources,{...spec,axis})).body;
  const model=await compare("model"),modules=await compare("modules");
  assert.equal(model.proposal.activationPin,sources.reviewPin);
  assert.equal(model.proposal.restoreReference,spec.control);
  assert.equal(model.proposal.control.model.digest,models[0].digest);
  assert.equal(model.proposal.candidate.model.digest,models[1].digest);
  assert.deepEqual(model.proposal.control.orderedModules,model.proposal.candidate.orderedModules);
  assert.deepEqual(modules.proposal.control.model,modules.proposal.candidate.model);
  assert.notDeepEqual(modules.proposal.control.orderedModules,modules.proposal.candidate.orderedModules);
  assert.equal(model.authority,"none");
  assert.equal(model.execution,"not_attempted");
  assert.equal(model.changesApplied,false);
});
test("M09 refuses a forged review, unresolved source pins, unsafe scope and no-op axis",async()=>{
  const {sources,spec}=await evolutionFixture();
  await assert.rejects(buildEvolution(sources,{...spec,disposition:"approve_execution"}),/disposition/);
  await assert.rejects(buildEvolution(sources,{...spec,commands:[]}),/axis/);
  await assert.rejects(buildEvolution(sources,{...spec,acceptance:"☃".repeat(257)}),/768/);
  await assert.rejects(buildEvolution({...sources,reviewPin:"d".repeat(64)},spec),/pin/);
  await assert.rejects(buildEvolution({...sources,workerName:"New profile"},spec),/desk/);
  const forged=JSON.parse(sources.reviewRaw);
  forged.body.recommendation=null;
  forged.sha256=createHash("sha256").update(canonical([forged.schema,forged.body])).digest("hex");
  await assert.rejects(buildEvolution({...sources,reviewRaw:canonical(forged),reviewPin:forged.sha256},spec),/differs/);
  const {store,t,options}=await activationFixture([verified(1)]);
  const same=await formationFor(store,"b",{model:models[1]});
  const files=[options.files[0],same];
  const reviewRaw=await reviewActivation({...options,files});
  const matched={...sources,files,transcriptRaw:t.raw,reviewRaw,reviewPin:JSON.parse(reviewRaw).sha256};
  await assert.rejects(buildEvolution(matched,{...spec,control:files[0].pin,axis:"modules"}),/No change/);
  const drift=await reviewActivation({...options,files,inventory:[models[0]]});
  await assert.rejects(buildEvolution({...matched,reviewRaw:drift,reviewPin:JSON.parse(drift).sha256},
    {...spec,control:files[0].pin}),/Confirm both/);
});
test("M09 dispositions preserve the same proposal, and offline replay rejects re-sealed authority changes",async()=>{
  const {sources,spec}=await evolutionFixture();
  const saved=await buildEvolution(sources,spec),r=JSON.parse(saved);
  const rejected=JSON.parse(await buildEvolution(sources,{...spec,disposition:"reject",reason:"Do not proceed."}));
  assert.equal(rejected.body.proposalSha256,r.body.proposalSha256);
  assert.notEqual(rejected.sha256,r.sha256);
  assert.deepEqual(await verifyEvolution(saved,r.sha256,sources),r);
  const forged=JSON.parse(saved);
  forged.body.authority="dispatch";
  forged.sha256=createHash("sha256").update(canonical([forged.schema,forged.body])).digest("hex");
  await assert.rejects(verifyEvolution(canonical(forged),forged.sha256,sources),/differs/);
  const dir=await mkdtemp(join(tmpdir(),"academy-evolution-"));
  try{
    const [a,b,t,v,o]=["a.phigenome","b.phigenome","transcript.json","activation.json","evolution.json"].map(n=>join(dir,n));
    await Promise.all([writeFile(a,sources.files[0].raw),writeFile(b,sources.files[1].raw),writeFile(t,sources.transcriptRaw),
      writeFile(v,sources.reviewRaw),writeFile(o,saved)]);
    const args=["scripts/verify-academy-evolution.mjs",a,sources.files[0].pin,b,sources.files[1].pin,t,v,
      sources.reviewPin,profile.name,o,r.sha256];
    assert.equal((await promisify(execFile)(process.execPath,args)).stdout,saved);
  }finally{await rm(dir,{recursive:true,force:true});}
});
