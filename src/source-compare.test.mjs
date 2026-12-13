import assert from "node:assert/strict";
import test from "node:test";
import {createHash} from "node:crypto";
import {compareSource} from "./source-compare.mjs";

const digest=x=>createHash("sha256").update(x).digest("hex");
const head="a".repeat(40);
const file=text=>Object.freeze({name:"src/main.rs",text,sha256:digest(text)});

test("line changes keep both numbering columns, source pin and proposed Windows bytes",async()=>{
  const source=file("a\r\nb\r\nc\r\n");
  const r=await compareSource(head,source,"a\nchanged\nc\n");
  assert.deepEqual(r.lines.map(l=>[l.flag,l.old,l.next]),[[" ",1,1],["−",2,null],["+",null,2],[" ",3,3]]);
  assert.equal(r.proposed,digest("a\r\nchanged\r\nc\r\n"));
  assert.equal(r.original,digest(source.text));assert.equal(r.head,head);
  assert.equal(r.added,1);assert.equal(r.removed,1);
});
test("EOF changes, whitespace, empty files and literal markup remain visible",async()=>{
  const r=await compareSource(head,file("x"),"x\n");
  assert.equal(r.lines[0].noEol,true);
  assert.equal(r.lines[1].noEol,false);
  assert.equal((await compareSource(head,file(""),"<script>")).lines[0].text,"<script>");
  assert.equal((await compareSource(head,file(" a\n"),"a\n")).removed,1);
  assert.equal((await compareSource(head,file("x\n"),"")).added,0);
});
test("unverified and unchanged snapshots cannot produce a comparison",async()=>{
  await assert.rejects(compareSource("0".repeat(40),file("x"),"e"),/snapshot/);
  await assert.rejects(compareSource(head,{...file("x"),text:"changed"},"e"),/digest/);
  await assert.rejects(compareSource(head,file("a\r\nb\n"),"c"),/Mixed/);
  await assert.rejects(compareSource(head,file("a\r\n"),"a\n"),/No changes/);
});
test("source comparison refuses unsafe control characters and oversized input",async()=>{
  for(const s of ["\0","\u202e","\u0007","\ud800","a\rb"])await assert.rejects(compareSource(head,file(""),s),/Control/);
  await assert.rejects(compareSource(head,file(""),"Φ".repeat(32769)),/64 KiB/);
  await assert.rejects(compareSource(head,file(""),"\n".repeat(4096)),/lines/);
  await assert.rejects(compareSource(head,file("a\n".repeat(260)),"b\n".repeat(260)),/edit limit/);
});
