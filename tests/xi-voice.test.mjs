import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {buildXiFormation,appendXiPlan,PLAN_KEY,snapshotXiRoster} from "../src/xi-formation.mjs";
import {VOICE_KEY,appendXiDraft,prepareXiDraft,readXiVoice} from "../src/xi-voice.mjs";

const fixture=readFileSync(new URL("../src/fixtures/xi-addressing-v1.json",import.meta.url),"utf8");
async function setup(){
  const storage=new Map(),store={getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,v)};
  const profiles=Array.from({length:12},(_,i)=>({name:"Agent "+(i+1),role:"brainc"}));
  const model={name:"fixture:local",digest:"e".repeat(64)};
  const roster=await snapshotXiRoster(profiles,{revision:0,current:profiles.map((_,i)=>({pin:i?null:model,locked:false}))},[model]);
  const pins={};
  for(const [mode,ids,key] of [["individual",["desk:01"],"desk"],["individual",["office:mikey"],"human"],["observer",[],"observer"],["full",[],"full"]]){
    const plan=await buildXiFormation(fixture,roster,{mode,ids,row:1});
    await appendXiPlan({store,expected:store.getItem(PLAN_KEY),plan,fresh:plan,fixtureRaw:fixture,active:()=>true});
    pins[key]=plan.sha256;
  }
  const options={fixture,plansRaw:store.getItem(PLAN_KEY),store,active:()=>true};
  const prepare=(body,planPin=pins.desk)=>prepareXiDraft({...options,raw:store.getItem(VOICE_KEY),planPin,body});
  const save=(preview,overrides={})=>appendXiDraft({...options,raw:store.getItem(VOICE_KEY),preview,...overrides});
  return {store,pins,options,prepare,save};
}
test("XI04 replays independent exact synthetic revisions without participant attribution",async()=>{
  const {store,pins,options,prepare,save}=await setup();
  const text="  <b>Draft</b>\nSecond line  ";
  const first=await save(await prepare(text));
  const human=await save(await prepare("Other voice",pins.human));
  const next=await save(await prepare("Correction"));
  assert.equal(first.record.text,text);
  assert.equal(first.record.authorship,"operator_self_attested");
  assert.equal(first.record.participant_response,false);
  assert.equal(first.record.authority,"none");
  assert.equal(first.record.delivery,"not_attempted");
  assert.equal(first.record.slot_id,"desk:01");
  assert.equal(human.record.slot_id,"office:mikey");
  assert.equal(next.prior,human.sha256);
  assert.equal(next.record.supersedes,first.sha256);
  assert.equal(next.record.revision,2);
  assert.deepEqual((await readXiVoice(store.getItem(VOICE_KEY),options.plansRaw,fixture)).rows,[first,human,next]);
});
test("XI04 refuses other modes, unpinned/changed fixtures, duplicate and invalid text",async()=>{
  const {pins,options,prepare,save}=await setup();
  for(const pin of [pins.observer,pins.full,"0".repeat(64)])await assert.rejects(prepare("Useful",pin),/sealed Individual/);
  for(const text of [" ", "🧬".repeat(1025),"x\u0000","x\u202E","\uD800"])await assert.rejects(prepare(text),/plain text/);
  await assert.rejects(prepareXiDraft({...options,fixture:fixture.trim(),raw:null,planPin:pins.desk,body:"Test"}),/pin/);
  await save(await prepare("Retain"));
  await assert.rejects(prepare("Retain"),/already exists/);
});
test("XI04 refuses stale, corrupted, altered and interrupted writes without replacing evidence",async()=>{
  const {store,options,prepare,save}=await setup();
  const first=await prepare("First"),second=await prepare("Alternative");
  await save(first);
  const saved=store.getItem(VOICE_KEY);
  await assert.rejects(save(second,{raw:null}),/changed/);
  const next=await prepare("Next");
  await assert.rejects(save(next,{active:()=>false}),/Office closed/);
  await assert.rejects(save(next,{store:{...store,getItem:k=>k===PLAN_KEY?null:store.getItem(k)}}),/changed/);
  await assert.rejects(save(next,{store:{...store,setItem:()=>{throw Error("quota");}}}),/quota/);
  await assert.rejects(save({...next,record:{...next.record,authority:"send"}}),/reviewed preview/);
  await assert.rejects(readXiVoice(saved.replace('"delivery":"not_attempted"','"delivery":"sent"'),options.plansRaw,fixture),/reconstructed/);
  await assert.rejects(readXiVoice(saved,null,fixture),/sealed Individual/);
  assert.equal(store.getItem(VOICE_KEY),saved);
  assert.equal(store.getItem(PLAN_KEY),options.plansRaw);
});
