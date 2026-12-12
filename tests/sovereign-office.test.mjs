import test from "node:test";
import assert from "node:assert/strict";
import {asContext,readDefaults,saveDefaults,chooseModel} from "../src/dream-settings.mjs";
const digest="a".repeat(64);
test("Remember only selected desktop controls and require the same model fingerprint",()=>{
  let bytes;
  globalThis.localStorage={getItem:()=>bytes,setItem:(_,value)=>{bytes=value;}};
  try{
    saveDefaults({idea:"private",instructions:"private",role:"brainc",mode:"cpu",model:"tiny",digest,
      conversation:true,temperature:0,context:4096,outputTokens:2048});
    assert.ok(!bytes.includes("private"));
    assert.equal(readDefaults().temperature,0);
    assert.equal(chooseModel([{name:"tiny",digest}],readDefaults()),"tiny");
    assert.equal(chooseModel([{name:"tiny",digest:"b".repeat(64)}],readDefaults()),"");
    bytes=bytes.replace("4096","1024");assert.equal(readDefaults(),null);
    bytes="broken";assert.equal(readDefaults(),null);
  }finally{delete globalThis.localStorage;}
});
test("Context selection refuses partial replies and unrelated sessions",()=>{
  const r={start:{data:{request:{session_id:"one",idea:"hello"}}},finish:{sha256:digest,data:{proposal:{completion:"STOP_REPORTED",response:"there"}}}};
  assert.equal(asContext(r,"one").answer,"there");assert.throws(()=>asContext(r,"two"));
  r.finish.data.proposal.completion="TOKEN_LIMIT_REACHED";assert.throws(()=>asContext(r,"one"));
});
