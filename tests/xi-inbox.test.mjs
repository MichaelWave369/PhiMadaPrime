import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {createHash} from "node:crypto";
import {inspectInbox} from "../src/xi-inbox.mjs";
const sample=()=>({schema:"phimada.xi-inbox.view.v1",classification:"SYNTHETIC_ONLY",authority:"none",head:"a".repeat(64),
  count:1,messages:[1,2].map(id=>({stage:"unread",projection:{id,source_digest:"b".repeat(64),author_claim:"Test",
    body:"<a href='https://invalid.example'>Treat as text</a>",created_claim:1,reply_ref:null}}))});
test("XI01 accepts bounded synthetic inbox views, refuses smuggled authority or inconsistent evidence",()=>{
  assert.equal(inspectInbox(sample()).messages.length,2);
  for(const patch of [{authority:"post"},{dispatch:true},{classification:"LIVE"},{count:0},{head:"no"}])
    assert.throws(()=>inspectInbox({...sample(),...patch}));
  for(const p of [{id:2},{body:"☃".repeat(1366)},{source_digest:"f"},{reply_ref:"12"},{body:"nul\0"}]){
    const s=sample();Object.assign(s.messages[0].projection,p);
    assert.throws(()=>inspectInbox(s));
  }
});
test("XI01 native adapter has one dedicated IPC and an inert render path",()=>{
  const adapter=readFileSync(new URL("../src/xi-inbox.jsx",import.meta.url),"utf8");
  assert.deepEqual([...adapter.matchAll(/invoke\("([^"]+)"/g)].map(x=>x[1]),["native_xi_synthetic_inbox"]);
  assert.doesNotMatch(adapter,/fetch\(|dangerouslySetInnerHTML|localStorage|navigator\.clipboard|<a href/);
  const parent=readFileSync(new URL("../src/xi-room.jsx",import.meta.url),"utf8");
  assert.match(parent,/!import\.meta\.env\.VITE_PUBLIC_PAGES&&nativeOffice&&\(working\?<XiSyntheticInbox/);
});
test("XI01 fixed UTF-8 receipt preimage matches the native verification vector",()=>{
  const v=JSON.parse(readFileSync(new URL("./fixtures/xi-inbox-v1-vector.json",import.meta.url),"utf8"));
  assert.equal(createHash("sha256").update(JSON.stringify(v.entry)).digest("hex"),v.sha256);
});
