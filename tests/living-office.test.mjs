import test from "node:test";
import assert from "node:assert/strict";
import {ROOMS,deskSignal,start,step,move,simulation} from "../src/living-office.mjs";

function arrive(s,i){
  const p=s.people[i];
  assert.ok(p.path.some(([,y])=>y===275));
  for(let j=0;j<200&&s.people[i].path.length;j++){
    const [x,y]=s.people[i].pos;
    s=step(s);
    const [a,b]=s.people[i].pos;
    assert.ok(Math.hypot(x-a,y-b)<=10);
  }
  assert.deepEqual(s.people[i].path,[]);
  return s;
}
test("all twelve workers reach each room through the corridor and return to their own desk",()=>{
  assert.equal(ROOMS.length,9);
  for(let i=0;i<12;i++)for(const r of ROOMS.slice(1)){
    const s=arrive(move(start(),i,r.id),i);
    assert.deepEqual(s.people[i].pos,r.seats[0]);
    assert.deepEqual(arrive(move(s,i,"office"),i).people[i].pos,start().people[i].pos);
  }
});
test("invalid moves, double booking and rerouting in transit are refused",()=>{
  let s=start();
  for(const i of [-1,12,"0","constructor"])assert.equal(move(s,i,"bath"),s);
  assert.equal(move(s,0,"unknown"),s);
  s=move(s,0,"bath");
  assert.equal(move(s,1,"bath"),s);
  assert.equal(move(s,0,"lunch"),s);
  for(let i=1;i<=4;i++)s=move(s,i,"conference");
  assert.equal(move(s,5,"conference"),s);
});
test("automatic breaks are deterministic and drain back to desks when disabled",()=>{
  let s=simulation(start(),{type:"rotate"});
  const seen=new Set();
  for(let n=0;n<4000;n++){
    assert.deepEqual(step(s),step(s));
    s=step(s);
    assert.equal(new Set(s.people.map(p=>p.room+p.seat)).size,12);
    s.people.forEach((p,i)=>{if(p.room!=="office")seen.add(i);});
  }
  assert.equal(seen.size,12);
  s=simulation(s,{type:"rotate"});
  for(let n=0;n<500;n++)s=step(s);
  assert.ok(s.people.every(p=>p.room==="office"&&!p.path.length));
});
test("reduced motion settles pending movement and reset clears the scene",()=>{
  const s=simulation(step(simulation(start(),{type:"rotate"})),{type:"settle"});
  assert.equal(s.rotation,false);
  assert.ok(s.people.every(p=>!p.path.length&&p.returnAt===null));
  assert.deepEqual(simulation(s,{type:"reset"}),start());
});
test("only latest valid open desk evidence is projected without private text",()=>{
  const t={desk:1,stage:"queued",created:1,history:[],brief:"secret"};
  for(const kind of ["reviewed","replied","convened"]){
    const latest={...t,history:[{at:5,change:{kind,body:"secret"}}]};
    const signal=deskSignal([latest,t,{...t,created:9,stage:"archived"},{...t,created:10,desk:2}],1);
    assert.equal(signal.kind,kind);
    assert.equal(JSON.stringify(signal).includes("secret"),false);
  }
  assert.equal(deskSignal([t],1).kind,"filed");
  assert.equal(deskSignal([{...t,stage:"held"}],1).kind,"held");
  assert.equal(deskSignal([null,{}, {...t,created:-2},{...t,stage:"bogus"}],1),null);
});
