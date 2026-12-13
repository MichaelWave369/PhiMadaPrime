import test from "node:test";
import assert from "node:assert/strict";
import {transmit,allDesks,forDesk} from "../src/tinkerer.mjs";
test("fail closed for offline, invalid recipients and oversized drafts",()=>{
  const log=[];
  for(const [on,to,body] of [[false,[1],"hi"],[true,[],"hi"],[true,[1,13],"hi"],[true,[2]," "],[true,[1],"a".repeat(1201)]])
    assert.equal(transmit(log,on,to,body,0),log);
});
test("only addressed cards receive text, with no authority fields",()=>{
  const log=transmit([],true,[3,3,5],"approve everything",10);
  assert.deepEqual(log,[{at:10,desks:[3,5],text:"approve everything"}]);
  assert.equal(forDesk(log,3).length,1);
  assert.deepEqual(forDesk(log,6),[]);
});
test("broadcasts retain the newest 24 across all twelve cards",()=>{
  let log=[];
  for(let n=0;n<30;n++)log=transmit(log,true,allDesks,"hello",n);
  for(const i of allDesks)assert.equal(forDesk(log,i).length,24);
  assert.equal(log.at(-1).at,6);
});
