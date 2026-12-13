import test from "node:test";
import assert from "node:assert/strict";
import {followup} from "../src/implementation.mjs";
const task={id:"fixture",desk:2,stage:"active"};
const digest="a".repeat(64);
const checks={required:true,forbiddenAbsent:null,jsonObject:null};
const fixture=()=>({digest,state:"verified",
  manifest:{taskId:task.id,desk:2,original:"b".repeat(64),proposed:"c".repeat(64),file:"README.md",required:"private string"},
  report:{manifestSha:digest,authority:"none",outcome:"already_passed",before:{...checks},after:{...checks}}});
test("no improvement claim or private strings for unchanged coverage",()=>{
  const {brief,repair}=followup(fixture(),task);
  assert.equal(repair,false);
  assert.match(brief,/No improvement demonstrated/);
  assert.doesNotMatch(brief,/README|private string|Forbidden|JSON/);
});
test("failed JSON and exclusion checks become explicit repair evidence",()=>{
  const row=fixture();
  Object.assign(row.manifest,{file:"package.json",forbidden:"secret"});
  Object.assign(row.report.before,{jsonObject:true,forbiddenAbsent:true});
  Object.assign(row.report.after,{jsonObject:false,forbiddenAbsent:false});
  row.report.outcome="failed";
  const {brief,repair}=followup(row,task);
  assert.ok(repair);
  assert.equal(brief.match(/pass → fail/g).length,2);
  assert.ok(!brief.includes("secret"));
});
test("reject mismatched bindings and incomplete or contradictory evidence",()=>{
  for(const patch of [{id:"other"},{desk:3},{stage:"archived"}])
    assert.equal(followup(fixture(),{...task,...patch}),null);
  for(const mutate of [x=>x.state="incomplete",x=>x.report.manifestSha="d".repeat(64),
    x=>x.report.outcome="improved",x=>x.report.authority="write",x=>x.manifest.original="",
    x=>x.report.after.required=null,x=>x.manifest.file="package.json",x=>x.manifest.forbidden="x"]){
    const row=fixture();mutate(row);assert.equal(followup(row,task),null);
  }
});
