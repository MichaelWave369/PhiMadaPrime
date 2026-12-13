import test from "node:test";
import assert from "node:assert/strict";
import {episodes} from "../src/director.mjs";
import {fresh,advance} from "../src/neighborhood.mjs";
import {socialView} from "../src/pub.mjs";

test("no world produces a clearly marked standalone episode",()=>{
  const [sample]=episodes(null);
  assert.equal(sample.source,"Sample");
  assert.equal(sample.scenes.at(-1).card,"Daily recap");
  assert.throws(()=>episodes(null,12));
});
test("history stays bounded, deterministic and separate from project data",()=>{
  const w=advance(fresh(),1440*10+280);
  w.project="PRIVATE";
  w.club.history[0].text="PRIVATE";
  const original=structuredClone(w),cuts=episodes(w);
  assert.deepEqual(w,original);
  assert.deepEqual(episodes(w),cuts);
  assert.equal(cuts.length,3);
  assert.ok(!JSON.stringify(cuts).includes("PRIVATE"));
  for(const r of cuts.slice(0,2)){
    assert.ok(r.start>=w.minute-1440&&r.end<=w.minute);
    assert.ok(r.scenes.every((s,i)=>s.at>=r.start&&s.at<=r.end&&(!i||s.at>=r.scenes[i-1].at)));
  }
});
test("each followed desk replays its recorded conversation, with no future lines",()=>{
  const w=advance(fresh(),800);
  for(let i=0;i<12;i++){
    const lines=episodes(w,i)[0].scenes.filter(s=>s.guest!=null);
    assert.deepEqual(lines.map(({who,text})=>({who,text})),socialView(w.club,w.minute,i,w.seed).talks[0].lines);
    assert.ok(lines.every(s=>s.who===i||s.guest===i));
  }
  w.club.history=[];
  assert.equal(episodes(w)[0].scenes.some(s=>s.guest!=null),false);
});
