import test from "node:test";
import assert from "node:assert/strict";
import {inspect,briefs,bytes,sourceReply,relay} from "../src/mission.mjs";
const digest="a".repeat(64),record={jobId:"job",digest};
const task={id:"src",desk:1,role:"brainc",brief:briefs[0],stage:"queued",history:[]};
test("all desk briefs are distinct, bounded and planning only",()=>{
  assert.equal(new Set(briefs).size,12);
  for(const b of briefs){assert.ok(bytes(b)<=4096);assert.match(b,/Unverified STRATA/);assert.match(b,/No execution/);}
});
test("preflight counts remaining tasks, links and requests without double booking",()=>{
  const board={count:1,tasks:[task]};
  assert.deepEqual(inspect(board,[]).gaps,[84,488,52]);
  assert.equal(inspect(board,[{session_id:"src"}]).states[0],"Check history");
  assert.equal(inspect({...board,count:490},[]).space,false);
  assert.equal(inspect(board,Array(53).fill({session_id:"other"})).space,false);
  assert.equal(inspect({count:2,tasks:[task,task]},[]).states[0],"Check assignment");
  const older={...task,brief:task.brief.replace("Sponsor:","Original sponsor:")};
  assert.equal(inspect({count:1,tasks:[older]},[]).states[0],"Check assignment");
  assert.throws(()=>inspect(board,[{}]));
});
test("only exact passages to a different desk within the byte limit",()=>{
  const quote="Try this",text=quote+" SECRET";
  const brief=relay(task,record,text,quote,"Challenge this.",2);
  assert.ok(brief.includes(digest)&&!brief.includes("SECRET"));
  for(const [q,n] of [[quote,1],["fake",2],["",2]])assert.throws(()=>relay(task,record,text,q,"Review",n));
  const large="Φ".repeat(2200);
  assert.throws(()=>relay(task,record,large,large,"Review",2));
});
test("reject stale, canceled and elevated sources",()=>{
  const data={schema:"phimada.dream-desk.portable.v1",authority:"none",
    start:{sha256:digest,data:{job_id:"job",request:{session_id:"src",role:"brainc",idea:task.brief}}},
    finish:{sha256:digest,data:{start_sha256:digest,admission:{lane:"ollama",job_id:"job",outcome:"succeeded",cancel_requested:false},
      proposal:{role:"brainc",completion:"STOP_REPORTED",dispatch_authority:false,merge_authority:false,response:"ok"}}}};
  assert.equal(sourceReply(record,task,data),"ok");
  for(const mutate of [b=>b.finish.sha256="b".repeat(64),b=>b.finish.data.proposal.merge_authority=true,
    b=>b.finish.data.admission.cancel_requested=true,b=>b.start.data.request.idea="changed",b=>b.finish=null]){
    const b=structuredClone(data);mutate(b);assert.throws(()=>sourceReply(record,task,b));
  }
});
