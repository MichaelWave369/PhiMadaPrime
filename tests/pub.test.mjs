import test from "node:test";
import assert from "node:assert/strict";
import {fresh,decode,advance,locate} from "../src/neighborhood.mjs";
import {pub,rounds,partner,socialView} from "../src/pub.mjs";

test("six mutual pairs per round, present in the pub, no self conversations",()=>{
  const s=fresh();
  for(let day=0;day<22;day++)for(const m of rounds){
    const at=day*1440+m;
    const pairs=new Set();
    s.homes.forEach((home,i)=>{
      const p=locate(home,at,s.seed,s.club.start);
      assert.equal(p.to,pub);
      assert.equal(p.moving,false);
      const j=partner(i,at,s.seed);
      assert.notEqual(i,j);
      assert.equal(partner(j,at,s.seed),i);
      pairs.add(Math.min(i,j));
    });
    assert.equal(pairs.size,6);
  }
});
test("fast-forward and single steps are identical including seven-day social replay",()=>{
  const initial=fresh();
  initial.club.settings.frequency=3;
  const s=advance(initial,14400);
  let slow=initial;
  for(let i=0;i<14400;i++)slow=advance(slow,1);
  assert.deepEqual(s,slow);
  assert.equal(s.club.history.length,24);
  const old=advance(initial,14400-1440);
  for(let i=0;i<12;i++){
    const view=socialView(s.club,old.minute,i,s.seed);
    assert.equal(view.talks.length,21);
    assert.deepEqual(view,socialView(old.club,old.minute,i,old.seed));
    assert.ok(view.counts.some(n=>n>=3));
  }
  assert.deepEqual(decode(JSON.stringify(s)),s);
});
test("personality, humor and length freeze per meeting and silent nights stay silent",()=>{
  let s=fresh();
  s.club.settings.humor=0;s.club.settings.words=32;
  s=advance(s,795);
  const before=socialView(s.club,s.minute,0,s.seed);
  const other=socialView(s.club,s.minute,before.talks[0].j,s.seed);
  assert.deepEqual(before.talks[0].lines,other.talks[0].lines);
  assert.ok(before.talks[0].lines.map(l=>l.text).join(" ").split(/\s+/).length<=32);
  s.club.settings={...s.club.settings,frequency:0,humor:2,voices:Array(12).fill(3)};
  s=advance(s,1440);
  assert.deepEqual(socialView(s.club,s.minute,0,s.seed),before);
  assert.equal(JSON.stringify(s.club).includes("text"),false);
});
test("legacy world loads without retroactive meetings, invalid records fail closed",()=>{
  const s=advance(fresh(),820);
  delete s.club;
  const migrated=decode(JSON.stringify(s));
  assert.deepEqual(advance(migrated,50).club.history,[]);
  assert.deepEqual(migrated.homes,s.homes);
  for(const change of [{frequency:4},{voices:[1]},{words:999},{humor:-1}]){
    const bad=fresh();
    Object.assign(bad.club.settings,change);
    assert.throws(()=>decode(JSON.stringify(bad)));
  }
  const bad=advance(fresh(),800);
  bad.club.history[0].at++;
  assert.throws(()=>decode(JSON.stringify(bad)));
});
