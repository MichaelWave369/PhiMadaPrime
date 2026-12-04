import test from "node:test";
import assert from "node:assert/strict";
import { parseOrderedMission, orderedViewState, ORDERED_LIMIT, ORDERED_STALE_MS } from "../src/ordered-mission.mjs";

const sha = n => n.repeat(40);
const digest = n => n.repeat(64);
const observed = "2026-12-02T02:30:00.123456+00:00";
const expires = "2026-12-02T23:57:00+00:00";
const now = Date.parse(observed);
const index = () => ({
  schema:"agentora.ordered-mission-index.v1",repository:"MichaelWave369/Agentora",
  repository_id:1167870912,issue_number:188,scope_sha256:digest("a"),
  observed_utc:observed,expires_utc:expires,window_state:"OPEN_WINDOW_UNVERIFIED",
  steps:[{step:1,index_state:"RUN_LINK_OBSERVED",run_id:101},
    {step:2,index_state:"RUN_LINK_OBSERVED",run_id:102},
    {step:3,index_state:"NO_INDEX_OBSERVED",run_id:null}],
  linked_steps:2,observation:"INDEX_ONLY_NOT_VERIFIED",
  dispatch_authority:false,merge_authority:false,product_verified_complete:false,
});
const history = () => {
  const v = index();
  return {...v,schema:"agentora.ordered-mission-history.v1",
    observation:"HISTORICAL_PREFIX_CORROBORATED",grant_run_id:99,control_sha:sha("a"),
    review_sha256:digest("b"),corroborated_merges:2,
    steps:v.steps.map((s,i)=>({...s,evidence_state:i<2?"HISTORICAL_MERGE_CORROBORATED":"UNVERIFIED_NO_RUN",
      pr_number:i<2?189+i:null,tested_sha:i<2?sha("d"):null,merge_sha:i<2?sha(i===0?"b":"c"):null}))};
};
const parse = v => parseOrderedMission(JSON.stringify(v));
const reject = v => assert.throws(()=>parse(v),/Invalid ordered mission/);

test("R1 and R2 exact contracts import without promoting authority",()=>{
  assert.deepEqual(parse(index()),index());
  assert.deepEqual(parse(history()),history());
});
test("two historical merge claims do not become a third merge",()=>{
  const v=history(); v.corroborated_merges=3; reject(v);
});
test("unknown fields and privilege claims fail closed",()=>{
  for(const key of ["dispatch_authority","merge_authority","product_verified_complete"]){
    const v=history(); v[key]=true; reject(v);
  }
  reject({...index(),token:"not allowed"});
  reject({...history(),repository_id:123});
  const v=history(); v.steps[0].url="https://example.invalid"; reject(v);
});
test("bad identity and unsafe numeric identifiers rejected",()=>{
  for(const issue_number of ["188",0,-1,Number.MAX_SAFE_INTEGER+1]) reject({...index(),issue_number});
  reject({...index(),repository:"another/private"});
  reject({...index(),scope_sha256:123});
});
test("duplicate run, grant run reuse, duplicate PR and merge rejected",()=>{
  let v=history(); v.steps[1].run_id=v.steps[0].run_id; reject(v);
  v=history(); v.steps[0].run_id=v.grant_run_id; reject(v);
  v=history(); v.steps[1].pr_number=v.steps[0].pr_number; reject(v);
  v=history(); v.steps[1].merge_sha=v.steps[0].merge_sha; reject(v);
});
test("no later run beyond a missing index or incomplete prefix",()=>{
  let v=index(); v.steps[0]={step:1,index_state:"NO_INDEX_OBSERVED",run_id:null}; v.linked_steps=1; reject(v);
  v=history(); Object.assign(v.steps[0],{evidence_state:"UNVERIFIED_RUN_PENDING",pr_number:null,tested_sha:null,merge_sha:null}); v.corroborated_merges=1; reject(v);
});
test("pending last run and missing index can be distinguished",()=>{
  const v=history(); Object.assign(v.steps[1],{evidence_state:"UNVERIFIED_RUN_PENDING",pr_number:null,tested_sha:null,merge_sha:null});
  v.corroborated_merges=1; assert.equal(parse(v).corroborated_merges,1);
});
test("fence without link is not a completed step",()=>{
  const v=index(); v.steps[2].index_state="FENCE_WITHOUT_RUN_LINK";
  assert.match(orderedViewState(parse(v),now).next,/Do not repeat submission/);
  v.steps[2].run_id=103; reject(v);
});
test("history does not accept revoked windows that backend refuses",()=>{
  reject({...history(),window_state:"REVOKED_OBSERVED"});
  assert.match(orderedViewState(parse({...index(),window_state:"REVOKED_OBSERVED"}),now).window,/Revocation/);
});
test("local clock recomputes stale and expired without promoting open to authorized",()=>{
  const v=parse(history());
  assert.equal(orderedViewState(v,now).stale,false);
  assert.equal(orderedViewState(v,now+ORDERED_STALE_MS+1).stale,true);
  assert.equal(orderedViewState(v,now-1).future,true);
  assert.match(orderedViewState(v,now).window,/authority unverified/);
  assert.match(orderedViewState(v,Date.parse(expires)).window,/Expired/);
  assert.equal(orderedViewState(v,Date.parse(expires)).remainingMs,null);
});
test("expired reports preserve historical data",()=>{
  const v=history(); v.window_state="EXPIRED"; v.observed_utc="2026-12-03T00:29:12Z";
  const parsed=parse(v); assert.equal(parsed.corroborated_merges,2);
  assert.match(orderedViewState(parsed,Date.parse(v.observed_utc)).next,/fresh authorized scope/);
});
test("malformed time, impossible calendar date and contradictory window rejected",()=>{
  for(const observed_utc of ["2026-02-30T00:00:00Z","2026-12-02","2026-12-02T02:30:00-08:00","bogus"])
    reject({...index(),observed_utc});
  reject({...index(),window_state:"EXPIRED"});
});
test("bad schema, excessive input and step counts rejected",()=>{
  reject({...index(),schema:"unknown"});
  reject({...index(),steps:[]});
  reject({...index(),steps:[...index().steps,...index().steps]});
  assert.throws(()=>parseOrderedMission(" ".repeat(ORDERED_LIMIT+1)),/Invalid ordered mission/);
});
