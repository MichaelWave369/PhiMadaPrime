import test from "node:test";
import assert from "node:assert/strict";
import {CLASS_IDS,ascKey,readCharacter,modelInventory,propose,commitCharacter} from "../src/ascendancy.mjs";
const id="office-c01",a={kind:"ollama",name:"model:a",digest:"a".repeat(64)},b={kind:"ollama",name:"model:b",digest:"b".repeat(64)};
const rows=modelInventory([a,b].map(x=>({...x,compatible:true,bytes:1024})));
const setup=()=>{
  const map=new Map([["phimada.desk-worker.v1.1",'{"name":"Kept","role":"brainc"}']]);
  const store={getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v)};
  let tail=Promise.resolve();
  const locks={request:(_key,f)=>{const p=tail.then(f);tail=p.catch(()=>{});return p;}};
  return {map,store,locks};
};
const doIt=(ctx,snapshot,action,over={})=>commitCharacter({id,...ctx,snapshot,action,expected:propose(snapshot,action,rows),loadInventory:async()=>rows,guard:()=>true,...over});
const edit=(index,item,label)=>({kind:"save",index,item,label});
test("12 existing identities initialize without writes; two sets persist, switch, restore without altering profile or roster",async()=>{
  const ctx=setup();assert.equal(CLASS_IDS.length,12);
  const init=readCharacter(ctx.store,id);
  assert.equal(ctx.map.size,1);assert.equal(init.record.state.active,null);
  let s=await doIt(ctx,init,edit(0,a,"Research"));
  s=await doIt(ctx,s,edit(1,b,"Engineering"));
  s=await doIt(ctx,s,{kind:"activate",index:0});
  s=await doIt(ctx,s,{kind:"activate",index:1});
  assert.equal(readCharacter(ctx.store,id).record.state.active,1);
  s=await doIt(ctx,s,{kind:"rollback"});
  assert.equal(s.record.state.active,0);assert.deepEqual(s.record.state.sets.map(x=>x.mainHand),[a,b]);
  assert.equal(ctx.map.size,2);assert.equal(readCharacter(ctx.store,"office-c02").record.revision,0);
});
test("old preview loses concurrent race, changed digest and incompatible rows refuse",async()=>{
  const ctx=setup(),s=readCharacter(ctx.store,id),act=edit(0,a,"One");
  const both=await Promise.allSettled([doIt(ctx,s,act),doIt(ctx,s,act)]);
  assert.deepEqual(both.map(x=>x.status),["fulfilled","rejected"]);
  const next=readCharacter(ctx.store,id);
  for(const row of [{...a,digest:b.digest,compatible:true},{...a,compatible:false}]){
    await assert.rejects(doIt(ctx,next,{kind:"activate",index:0},{loadInventory:async()=>modelInventory([row])}),/Exact compatible/);
    assert.equal(ctx.store.getItem(ascKey(id)),next.raw);
  }
});
test("locks guard edit, duplicate and restore; unlock is an explicit separate change",async()=>{
  const ctx=setup();let s=await doIt(ctx,readCharacter(ctx.store,id),edit(0,a,"A"));
  s=await doIt(ctx,s,{kind:"lock",index:0});
  assert.throws(()=>propose(s,edit(0,b,"B"),rows),/Unlock/);
  assert.throws(()=>propose(s,{kind:"duplicate",index:0},rows),/Unlock/);
  assert.throws(()=>propose(s,{kind:"rollback"},rows),/locked/);
  s=await doIt(ctx,s,{kind:"unlock",index:0}); s=await doIt(ctx,s,{kind:"duplicate",index:1});
  assert.deepEqual(s.record.state.sets[1].mainHand,a);
});
test("fail closed on corrupt data, unknown equipment, duplicate inventory, missing locks and a storage interruption",async()=>{
  const ctx=setup(),s=readCharacter(ctx.store,id),act=edit(0,a,"One");
  assert.throws(()=>modelInventory([{...a,compatible:true},{...a,compatible:true}]),/ambiguous/);
  assert.throws(()=>propose(s,edit(0,{...a,kind:"shell"},"One"),rows),/Invalid/);
  await assert.rejects(doIt(ctx,s,act,{locks:null}),/lock/);
  await assert.rejects(doIt(ctx,s,act,{guard:()=>false}),/off/);
  await assert.rejects(doIt(ctx,s,act,{store:{...ctx.store,setItem(){throw Error("quota");}}}),/quota/);
  assert.equal(ctx.store.getItem(ascKey(id)),null);
  ctx.store.setItem(ascKey(id),"{bad");
  assert.throws(()=>readCharacter(ctx.store,id),/damaged/);
  assert.equal(ctx.store.getItem(ascKey(id)),"{bad");
});
test("an Office stop while inventory is in flight leaves exact committed bytes and needs a new apply",async()=>{
  const ctx=setup();
  const before=await doIt(ctx,readCharacter(ctx.store,id),edit(0,a,"Research"));
  const beforeAll=[...ctx.map];
  const activate={kind:"activate",index:0};
  let enabled=true,started,finish;
  const waiting=new Promise(resolve=>{started=resolve;});
  const inventory=new Promise(resolve=>{finish=resolve;});
  const pending=doIt(ctx,before,activate,{guard:()=>enabled,loadInventory:()=>{started();return inventory;}});
  await waiting;
  enabled=false;
  finish(rows);
  await assert.rejects(pending,/Working Office or local data changed/);
  assert.deepEqual([...ctx.map],beforeAll);
  assert.equal(readCharacter(ctx.store,id).record.state.active,null);
  assert.equal((await doIt(ctx,readCharacter(ctx.store,id),activate)).record.state.active,0);
});
