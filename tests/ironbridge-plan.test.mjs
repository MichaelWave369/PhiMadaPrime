import test from "node:test";
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {canonical,parseCanonical,fingerprint,mission,node,context,graphStatus} from "../src/ironbridge-plan.mjs";
import {fixturePlan,fixtureContext,fixtureId} from "../src/ironbridge-fixtures.mjs";

test("IB01 canonical bytes independent of key order and SHA-256 matches a separate implementation",async()=>{
  const bytes='{"a":[true,null,4],"b":"x"}';
  assert.equal(canonical({b:"x",a:[true,null,4]}),bytes);
  assert.equal(await fingerprint({a:[true,null,4],b:"x"}),createHash("sha256").update(bytes).digest("hex"));
  assert.deepEqual(parseCanonical(bytes),{a:[true,null,4],b:"x"});
  for(const raw of ['{"a":1,"a":2}','{"b":2,"a":1}','{"a":1.0}','{"a":-0}','{"a":9007199254740992}','{"a":1}\n','{"__proto__":0}'])
    assert.throws(()=>parseCanonical(raw));
  for(const v of [NaN,-0,[],[1,,2],new Date(),{x:"\n"},{x:"π"},undefined]){
    if(Array.isArray(v)&&!v.length)continue;
    assert.throws(()=>canonical(v));
  }
  assert.throws(()=>parseCanonical(" ".repeat(262145)),/byte limit/);
  assert.throws(()=>canonical(JSON.parse("[".repeat(20)+"0"+"]".repeat(20))),/nesting/);
});
test("IB01 refuses unknown fields, commands, URLs, authority, noncanonical pins and impossible observations",async()=>{
  const p=await fixturePlan(),w=fixtureContext(p);
  assert.equal(mission(p),p);assert.equal(context(w),w);
  for(const change of [{command:"echo hello"},{url:"https://fixture.invalid"},{path:"C:/home"},{authority:"run"},{token:"secret"}])
    assert.throws(()=>mission({...p,...change}),/envelope/);
  assert.throws(()=>mission({...p,reference:{kind:"xi_fixture",id:"https://fixture.invalid"}}),/inert/);
  assert.throws(()=>mission({...p,pins:{...p.pins,workflow:"F".repeat(64)}}),/pins/);
  assert.throws(()=>mission({...p,execution:{...p.execution,repo:"000901"}}),/repository/);
  assert.throws(()=>node({...w.telemetry,source:"native"}),/synthetic/);
  assert.throws(()=>node({...w.telemetry,authority:"idle"}),/observation/);
  assert.throws(()=>node({...w.telemetry,ram:{total:32768,free:32769}}),/observation/);
  assert.throws(()=>node({...w.telemetry,cpu:{logical:24,load:-1}}),/observation/);
  assert.throws(()=>node({...w.telemetry,gpu:{evidence:"a".repeat(64),vram:null}}),/observation/);
  assert.throws(()=>mission({...p,budget:{...p.budget,cpu:0}}),/budget/);
});
test("IB01 graph bounds require exact nodes and detect cycles, even outside the chosen path",async()=>{
  const p=await fixturePlan(),a=fixtureId(88),b=fixtureId(89);
  assert.equal(graphStatus([{id:p.id,depends:[]}],p),null);
  assert.equal(graphStatus([{id:p.id,depends:[]},{id:a,depends:[b]},{id:b,depends:[a]}],p),"dependency_cycle");
  assert.equal(graphStatus([{id:p.id,depends:[a]},{id:a,depends:[]}],p),"graph_unbound");
  assert.equal(graphStatus([{id:p.id,depends:[a]}],p),"graph_unbound");
  assert.throws(()=>graphStatus(Array.from({length:33},(_,i)=>({id:fixtureId(i+1),depends:[]})),p),/graph/);
});
