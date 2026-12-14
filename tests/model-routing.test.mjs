import test from "node:test";
import assert from "node:assert/strict";
import {rankModels,metrics} from "../src/model-routing.mjs";
const g=2**30;
const models=["small","resident","large"].map((name,i)=>({name,digest:"abc"[i].repeat(64),bytes:[1,6,20][i]*g}));
const live={...models[1],size:6*g,size_vram:4*g,context_length:8192};
const sample={available:16*g,total:32*g,gpu:[8*g,12*g]};
const rank=(rows=[live],prefs=new Map(),vram=0,pin=null)=>rankModels(models,rows,sample,4,vram,["gaia","brainc"],prefs,pin);
test("fit first, then exact preferences, reusable context and size",()=>{
  assert.equal(rank()[0].index,1);
  assert.equal(rank(null)[0].index,0);
  const prefs=new Map([["gaia",models[2].digest],["brainc",models[0].digest]]);
  assert.deepEqual(rank([live],prefs).map(x=>x.index),[0,1,2]);
  assert.ok(rank([live],prefs)[2].hold);
});
test("identity mismatch, duplicate matches and short contexts receive no reuse priority",()=>{
  for(const rows of [[live,live],[{...live,digest:models[0].digest}],[{...live,context_length:4096}],[{...live,size_vram:7*g}]]){
    assert.equal(rank(rows)[0].index,0);
  }
});
test("budget, recovery pin and invalid memory constrain recommendations",()=>{
  assert.ok(rank([],new Map(),10).every(x=>x.hold));
  assert.deepEqual(rank([],new Map(),0,models[1].digest).filter(x=>!x.hold).map(x=>x.index),[1]);
  assert.throws(()=>rankModels(models,[],{available:22,total:3},4,0,[],new Map()));
});
test("runtime figures only use matching observations and omit private content",()=>{
  const plan={model:live.name,digest:live.digest};
  const r={provider:"ollama_loopback",requested_context_tokens:8192,first_text_ms:0,response:"secret",provider_reported_residency:live};
  assert.equal(metrics(null,plan),null);
  assert.match(metrics(r,plan),/First text 0 ms.*Rate unknown.*4.00 of 6.00/);
  assert.doesNotMatch(metrics(r,plan),/secret/);
  assert.match(metrics(r,{...plan,digest:"x"}),/Residency unknown/);
});
