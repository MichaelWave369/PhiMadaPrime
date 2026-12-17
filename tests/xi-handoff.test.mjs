import test from "node:test";
import assert from "node:assert/strict";
import {mkdtemp, rm, writeFile} from "node:fs/promises";
import {readFileSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {spawnSync} from "node:child_process";
import {createHash} from "node:crypto";
import {appendXiPlan,buildXiFormation,PLAN_KEY,snapshotXiRoster} from "../src/xi-formation.mjs";
import {appendXiCollective,previewXiCollective,COLLECTIVE_KEY} from "../src/xi-collective.mjs";
import {appendXiHandoff,previewXiHandoff,verifyXiHandoff,readXiHandoffs,HANDOFF_KEY} from "../src/xi-handoff.mjs";

const fixture=readFileSync(new URL("../src/fixtures/xi-addressing-v1.json",import.meta.url),"utf8");
const note=(slot,position,text)=>({kind:"contribution",slot,position,text});
const draft=refs=>({kind:"candidate",format:"synthesis",refs,text:" Keep dissent visible.\nLiteral <script>π</script> "});
async function setup(){
  const map=new Map(),store={getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v)};
  const profiles=Array.from({length:12},(_,i)=>({name:"Agent "+(i+1),role:"brainc"}));
  const roster=await snapshotXiRoster(profiles,{revision:0,current:profiles.map(()=>({pin:null,locked:false}))},null);
  const plan=await buildXiFormation(fixture,roster,{mode:"team",ids:["desk:01","office:mikey","office:ori"],row:1});
  await appendXiPlan({store,expected:null,plan,fresh:plan,fixtureRaw:fixture,active:()=>true});
  const fixed={store,plansRaw:store.getItem(PLAN_KEY),fixture,active:()=>true};
  const add=async input=>{
    const params={...fixed,raw:store.getItem(COLLECTIVE_KEY),pin:plan.sha256};
    return appendXiCollective({...params,preview:await previewXiCollective({...params,input})});
  };
  const params=()=>({...fixed,raw:store.getItem(HANDOFF_KEY),collectiveRaw:store.getItem(COLLECTIVE_KEY),formationPin:plan.sha256});
  const preview=()=>previewXiHandoff(params());
  const save=(packet,overrides={})=>appendXiHandoff({...params(),preview:packet,...overrides});
  const verdict=(packet,expectedPin=packet.sha256)=>verifyXiHandoff({...params(),packetRaw:JSON.stringify(packet),expectedPin});
  return {plan,store,add,params,preview,save,verdict};
}
async function reviewed(x,disposition="retain_for_local_review"){
  const a=await x.add(note("desk:01","proposal","Private note"));
  const b=await x.add(note("office:mikey","dissent","A dissenting note"));
  const c=await x.add(draft([a.sha256,b.sha256]));
  const r=await x.add({kind:"review",candidate:c.sha256,disposition});
  return {a,b,c,r};
}
test("XI07 seals exact bytes, synthetic target, dissent, missing slots and local review without transport",async()=>{
  const x=await setup(),{a,b,c,r}=await reviewed(x),p=await x.preview();
  assert.deepEqual(await x.preview(),p);
  assert.equal(p.body.shape_only.text,c.record.input.text);
  assert.equal(p.body.shape_only.reply_to,x.plan.body.source.source_id);
  assert.match(p.body.shape_only.request_id,/^xi07-[a-f0-9]{56}$/);
  assert.equal(p.body.binding.review_sha256,r.sha256);
  assert.deepEqual(p.body.binding.contribution_sha256,[a.sha256,b.sha256]);
  assert.deepEqual(p.body.binding.dissent_sha256,[b.sha256]);
  assert.deepEqual(p.body.binding.missing_slots,["office:ori"]);
  assert.equal(p.body.authority,"none");
  assert.equal(p.body.bridge_review,"not_performed");
  assert.equal(p.body.live_transport,"disabled");
  assert(!JSON.stringify(p).includes("Private note"));
  const receipt=await x.save(p);
  assert.deepEqual((await readXiHandoffs(x.params())).rows,[receipt]);
  assert.equal((await x.verdict(p)).scope,"current_candidate");
  await assert.rejects(x.save(p),/Duplicate/);
});
test("XI07 holds unreviewed and returned candidates, refuses stale saves; old verified packets remain historical",async()=>{
  const x=await setup();
  await assert.rejects(x.preview(),/current XI05 review/);
  await reviewed(x,"return_for_revision");
  await assert.rejects(x.preview(),/current XI05 review/);
  const y=await setup();await reviewed(y);
  const p=await y.preview(),snap=y.params(),receipt=await y.save(p);
  await y.add(note("office:ori","concern","New operator context"));
  await assert.rejects(y.preview(),/current XI05 review/);
  await assert.rejects(y.save(p,snap),/history changed/);
  assert.equal((await y.verdict(p)).scope,"historical_only");
  assert.deepEqual((await readXiHandoffs(y.params())).rows,[receipt]);
});
test("XI07 refuses edited or re-sealed text, target, scope and evidence; no overwrite on interruption",async()=>{
  const x=await setup();await reviewed(x);
  const p=await x.preview(),before=x.params();
  await assert.rejects(x.verdict(p,"0".repeat(64)),/pin differs/);
  for(const mutate of [q=>q.body.shape_only.text+="!",q=>q.body.shape_only.reply_to++,q=>q.body.authority="send",
    q=>q.body.binding.dissent_sha256=[],q=>q.body.binding.review_sha256="9".repeat(64)]){
    const q=structuredClone(p);mutate(q);
    q.sha256=createHash("sha256").update(JSON.stringify([q.schema,q.body])).digest("hex");
    await assert.rejects(x.verdict(q),/differs|missing/);
  }
  await assert.rejects(x.save(p,{active:()=>false}),/closed/);
  await assert.rejects(x.save(p,{store:{getItem:x.store.getItem,setItem:()=>{throw Error("quota");}}}),/quota/);
  assert.equal(x.store.getItem(HANDOFF_KEY),null);
  assert.equal(x.store.getItem(COLLECTIVE_KEY),before.collectiveRaw);
});
test("XI07 clean-process verifier checks canonical synthetic packet without writing or activating anything",async()=>{
  const x=await setup();await reviewed(x);
  const p=await x.preview(),{plansRaw,collectiveRaw}=x.params();
  const dir=await mkdtemp(join(tmpdir(),"xi07-packet-"));
  try{
    const files=[join(dir,"packet"),join(dir,"plans"),join(dir,"events")];
    for(const [i,raw] of [JSON.stringify(p),plansRaw,collectiveRaw].entries())await writeFile(files[i],raw);
    const run=pin=>spawnSync(process.execPath,["scripts/verify-xi-offline-reply.mjs",files[0],pin,...files.slice(1)],{encoding:"utf8"});
    const good=run(p.sha256);
    assert.equal(good.status,0,good.stderr);
    assert.deepEqual(JSON.parse(good.stdout),{sha256:p.sha256,scope:"current_candidate",authority:"none",delivery:"not_attempted"});
    await writeFile(files[0],JSON.stringify(p)+"\n");
    assert.equal(run(p.sha256).status,1);
  }finally{await rm(dir,{recursive:true,force:true});}
});
