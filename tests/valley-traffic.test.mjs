import test from "node:test";
import assert from "node:assert/strict";
import {trafficLayout} from "../src/valley-traffic.mjs";
import {fresh,locate} from "../src/neighborhood.mjs";

function verify(people){
  const rendered=trafficLayout(people);
  assert.deepEqual(rendered.map(c=>c.i).sort((a,b)=>a-b),people.flatMap((p,i)=>p.moving?[i]:[]));
  for(const [i,c] of rendered.entries()){
    assert(c.x>=24&&c.x<=936&&c.y>=123&&c.y<=290);
    for(const earlier of rendered.slice(0,i)){
      assert(Math.abs(c.y-earlier.y)>=31||Math.abs(c.x-earlier.x)>=46);
    }
  }
}
test("family driveways, opposing lanes and crowded stops keep all active plates visible",()=>{
  for(const seed of [369,1,999999]){
    const homes=fresh().homes.map((h,i)=>({...h,shift:seed===369?0:(i%3-1)*30}));
    for(let t=360;t<=1320;t++){
      const people=homes.map(h=>locate(h,t,seed,360));
      verify(people);
    }
  }
});
test("twelve vehicles departing a single venue are laid out without altering the replay",()=>{
  for(const x of [160,320,480,640,800]){
    const people=Array.from({length:12},()=>({moving:true,pos:[x,220],path:[[x,220],[160,220]]}));
    const before=structuredClone(people);
    verify(people);
    assert.deepEqual(trafficLayout(people),trafficLayout(before));
    assert.deepEqual(people,before);
  }
});
