import {test} from "node:test";
import assert from "node:assert/strict";
import {films,vectors} from "../src/thinktank-optics.mjs";

test("the three silent projector patterns have distinct, repeatable still frames",()=>{
  const frames=films.map((_,i)=>vectors(i,0));
  assert.equal(new Set(frames.map(lines=>lines.join(""))).size,3);
  for(const [i,lines] of frames.entries()){
    assert.deepEqual(vectors(i,0),lines);
    assert.notDeepEqual(vectors(i,.5),lines);
  }
});
test("the vector display remains bounded across long sessions",()=>{
  for(const i of films.keys())for(const seconds of [0,.01,.4,8.25,600,3600,86400]){
    const layers=vectors(i,seconds);
    assert.equal(layers.length,4);
    assert.ok(layers.join("").length<26000);
    for(const line of layers){
      assert.match(line,/^[MLVahm.\d -]*$/);
      for(const [,x,y] of line.matchAll(/[ML](-?[\d.]+) (-?[\d.]+)/g)){
        assert.ok(Math.abs(Number(x))<=150);
        assert.ok(Math.abs(Number(y))<=55);
      }
    }
  }
});
