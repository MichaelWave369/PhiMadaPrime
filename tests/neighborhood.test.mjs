import test from "node:test";
import assert from "node:assert/strict";
import {fresh,decode,advance,edit,homesAt,locate,ids,route,point,publicPlaces} from "../src/neighborhood.mjs";

test("all residences connect by axis-aligned roads to every public stop",()=>{
  assert.equal(new Set(ids).size,12);
  for(const from of ids)for(const to of publicPlaces){
    const road=route(from,to);
    assert.deepEqual(road[0],point(from));
    assert.deepEqual(road.at(-1),point(to));
    assert.deepEqual(road,route(to,from).reverse());
    road.slice(1).forEach(([x,y],i)=>assert.ok(road[i][0]===x||road[i][1]===y));
  }
  assert.throws(()=>route("unknown",ids[0]));
});
test("all shifts commute, take lunch, visit recreation and return home",()=>{
  for(const h of fresh().homes)for(const shift of [-30,0,30]){
    const at=t=>locate({...h,shift},t,369);
    assert.equal(at(300).to,h.id);
    assert.equal(at(480).to,"Office");
    assert.equal(at(480).moving,false);
    assert.ok(["Patio","Park"].includes(at(750).to));
    assert.equal(at(840).to,"Office");
    assert.ok(["Park","Arcade"].includes(at(1150).to));
    assert.equal(at(1400).to,h.id);
    for(let t=0;t<1440;t++){
      const p=at(t);
      assert.ok(p.next>t);
      assert.ok(p.pos.every(Number.isFinite));
    }
  }
});
test("clock acceleration and replay reproduce exact positions after rolling checkpoints",()=>{
  let s=fresh();
  const frames=[];
  const frame=(state,t)=>homesAt(state,t).map(h=>locate(h,t,state.seed));
  for(let i=0;i<70;i++){
    s=advance(s,60);
    if(i%4===0)s=edit(s,{...s.homes[0],hobby:i%3,shift:i%8?30:-30});
    frames.push([s.minute,frame(s,s.minute)]);
  }
  const restored=decode(JSON.stringify(s));
  for(const [t,expected] of frames.slice(-25))assert.deepEqual(frame(restored,t),expected);
  assert.deepEqual(advance(advance(s,5),55),advance(s,60));
});
test("reject invalid data and bound the edit history without losing the checkpoint",()=>{
  const s=fresh();
  for(const bad of [{version:2},{minute:-1},{seed:0},{homes:s.homes.slice().reverse()},{events:[{...s.homes[0],at:361}]},{events:[null]}])
    assert.throws(()=>decode(JSON.stringify({...s,...bad})));
  let full=s;
  for(let i=0;i<96;i++)full=edit(full,{...s.homes[0],roof:3});
  assert.equal(edit(full,s.homes[1]),full);
  const later=advance(full,1440);
  assert.equal(later.homes[0].roof,3);
  assert.equal(later.events.length,0);
});
