import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {execFileSync} from "node:child_process";
import {createHash} from "node:crypto";
import {evaluateSyntheticAddressing,FIXTURE_PIN,reviewPinnedAddressing} from "../src/xi-addressing.mjs";

const raw=readFileSync(new URL("../src/fixtures/xi-addressing-v1.json",import.meta.url),"utf8");
const fixture=()=>JSON.parse(raw);
const expected=[
  "address_matched","exact_duplicate","address_matched","unresolved_address","unresolved_address",
  "other_recipient","unresolved_address","unresolved_sender","unresolved_sender","self_echo",
  "address_matched","unresolved_reply","conflicting_source_id","unresolved_reply","conflicting_source_id",
  "outside_room","unresolved_reply","address_matched","unresolved_reply","unresolved_reply",
  "address_matched","unresolved_reply"
];
test("XI02 all 22 rows meet the frozen classification and reply target expectations",async()=>{
  const r=await reviewPinnedAddressing(raw),rows=r.body.results;
  assert.equal(createHash("sha256").update(raw).digest("hex"),FIXTURE_PIN);
  assert.deepEqual(rows.map(x=>x.status),expected);
  assert.equal(rows[1].sha256,rows[0].sha256);
  assert.equal(rows[1].duplicate_of,1);
  assert.deepEqual(rows.filter(x=>x.linked_parent).map(x=>[x.row,x.linked_parent]),
    [[3,{id:1,row:1,sha256:rows[0].sha256}]]);
  assert.notEqual(rows[12].sha256,rows[14].sha256);
  assert.equal(r.body.authority,"none");
  assert.equal(r.body.delivery,"not_attempted");
  assert(!JSON.stringify(r).includes("invalid.example"));
});
test("XI02 content and display claims cannot supply an address or trigger echo detection",async()=>{
  const f=fixture();
  f.rows=[{...f.rows[0],id:24,recipient:null,author_claim:"ΦSeat",body:"fixture:phi-seat"},
    {...f.rows[0],id:25,author_claim:"ΦSeat",body:"Not a self echo"}];
  assert.deepEqual((await evaluateSyntheticAddressing(f)).map(x=>x.status),["unresolved_address","address_matched"]);
});
test("XI02 source identity is scoped by room and cannot link across rooms or resolve a cycle",async()=>{
  const f=fixture(),base=f.rows[0];
  f.rows=[{...base,room:"fixture:other-room"},{...base,id:2,reply_to:1},
    {...base,id:3,reply_to:4},{...base,id:4,reply_to:3},
    {...base,id:5},{...base,id:5,room:"fixture:other-room",body:"same numeric ID elsewhere"}];
  assert.deepEqual((await evaluateSyntheticAddressing(f)).map(x=>x.status),
    ["outside_room","unresolved_reply","unresolved_reply","unresolved_reply","address_matched","outside_room"]);
});
test("XI02 any conflicting occurrence suppresses the entire lineage, even when it is the final observed row",async()=>{
  const f=fixture(),base=f.rows[0];
  f.rows=[base,{...base,id:2,reply_to:1},base,{...base,recipient:"fixture:other-seat"}];
  assert.deepEqual((await evaluateSyntheticAddressing(f)).map(x=>x.status),
    ["conflicting_source_id","unresolved_reply","conflicting_source_id","conflicting_source_id"]);
});
test("XI02 malformed, live, oversized, unauthorized or reserialized fixture is refused",async()=>{
  for(const value of [raw.trim(),raw.replace('"authority":"none"','"authority":"none","authority":"none"'),"x".repeat(65537)])
    await assert.rejects(reviewPinnedAddressing(value),/pin/);
  for(const patch of [{recipient:"ΦSeat"},{id:"1"},{id:2**53},{origin:"live"},{reply_to:0},
    {body:"☃".repeat(1366)},{sender:"https://invalid.example"},{tool:"send"}]){
    const f=fixture();f.rows[0]={...f.rows[0],...patch};
    await assert.rejects(evaluateSyntheticAddressing(f),/shape/);
  }
  await assert.rejects(evaluateSyntheticAddressing({...fixture(),authority:"post"}),/envelope/);
});
test("XI02 fresh-process receipt is exact and the private panel has no dispatcher or storage API",async()=>{
  const args=["scripts/xi-addressing-replay.mjs"],r=await reviewPinnedAddressing(raw);
  const run=()=>execFileSync(process.execPath,args,{encoding:"utf8"});
  assert.equal(run(),JSON.stringify(r)+"\n");
  assert.equal(run(),JSON.stringify(r)+"\n");
  assert.equal(r.sha256,"8db0c493eaf5172defa6adf64db0535cb9ba198788122d55d05499da2ad6420f");
  const ui=readFileSync(new URL("../src/xi-addressing.jsx",import.meta.url),"utf8");
  assert.doesNotMatch(ui,/invoke\(|fetch\(|dangerouslySetInnerHTML|localStorage|navigator\.clipboard/);
  const parent=readFileSync(new URL("../src/xi-room.jsx",import.meta.url),"utf8");
  assert.match(parent,/!import\.meta\.env\.VITE_PUBLIC_PAGES&&nativeOffice&&working&&<XiAddressingRehearsal/);
});
