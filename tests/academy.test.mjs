import test from "node:test";
import assert from "node:assert/strict";
import {readPlan,savePlan,defaults,courses,stages,exercise,lesson,suggest,compare,progression} from "../src/academy.mjs";
const worker={name:"Demo",role:"gaia"};
test("sparse suggestions are deterministic, bounded and never copy the task",()=>{
  assert.deepEqual(suggest("memory GPU cache queue test",3).map(x=>x.i),[2,3]);
  assert.equal(suggest("",3)[0].i,defaults(3).modules[0]);
  assert.throws(()=>lesson({stage:1,modules:[2,2]}));
  assert.throws(()=>lesson({stage:0,modules:[0,1,3]}));
  assert.throws(()=>lesson({stage:8,modules:[0]}));
});
test("all desks, stages and hybrid sets fit the request and select only two modules",async()=>{
  for(let desk=1;desk<=12;desk++)for(let stage=0;stage<stages.length;stage++){
    for(let set=1;set<=9;set++){
      const modules=[desk%6,(desk+1)%6];
      const l=await exercise(desk,worker,{stage,modules},set);
      assert.match(l.code,/^[a-f0-9]{8}$/);
      assert.match(l.answer,/^\d+ \d+$/);
      assert.ok(new TextEncoder().encode(l.instructions).length<=1024);
      assert.equal(l.instructions.includes("Example:"),stage===0);
      assert.ok(!l.instructions.includes(courses[(desk+2)%6].name+" ·"));
    }
  }
});
test("isolated per-desk plan changes, rollback, invalid data and stale writes",()=>{
  const entries=new Map(),store={getItem:k=>entries.get(k)??null,setItem:(k,v)=>entries.set(k,v)};
  const config={stage:2,modules:[1,2]};
  const saved=savePlan(store,1,null,config);
  assert.deepEqual(readPlan(store,1).current,config);
  assert.equal(readPlan(store,2).raw,null);
  assert.throws(()=>savePlan(store,1,null,config));
  assert.deepEqual(savePlan(store,1,saved.raw,saved.previous).current,defaults(1));
  assert.throws(()=>readPlan({getItem:()=>"{}"},1));
});
test("separate fingerprints, stale prompts, shared context and interrupted runs cannot form a pair",async()=>{
  const lab=await exercise(1,worker,defaults(1),1);
  const history=[],records={};
  function add(arm,char){
    const job_id=String(history.length+1),session_id=lab.code+(arm?"-a":"-b")+job_id,digest=char.repeat(64);
    history.push({job_id,session_id,outcome:"succeeded",model:"demo"});
    const settings={digest,instructions:arm,context:8192,temperature_tenths:0,conversation:true,prior:[]};
    const request={session_id,idea:lab.idea,model:"demo",role:worker.role,settings,output_tokens:2048,mode:"automatic"};
    const proposal={role:worker.role,response:lab.answer,model:"demo",observed_model_digest:digest,completion:"STOP_REPORTED",
      classification:"OLLAMA_RESPONSE_UNVERIFIED_PROPOSAL",dispatch_authority:false,merge_authority:false,requested_tokens:2048,
      runtime:{provider:"ollama_loopback",mode:"automatic",requested_context_tokens:8192}};
    records[job_id]={schema:"phimada.dream-desk.portable.v1",authority:"none",start:{sha256:digest,data:{job_id,request}},
      finish:{sha256:job_id.repeat(64),data:{start_sha256:digest,proposal,admission:{job_id,lane:"ollama",outcome:"succeeded",cancel_requested:false}}}};
    return request;
  }
  add("","a");add(lab.instructions,"b");
  add(lab.instructions,"a").idea="edited";add("","b").settings.prior=[{}];
  add("","b");history.at(-1).outcome="failed";
  add(lab.instructions,"a").settings.instructions="";
  const result=await compare(lab,history,async id=>records[id]);
  assert.equal(result.excluded,4);assert.equal(result.groups.length,2);
  assert.ok(progression([{number:1,...result}],0).every(g=>g.total===0));
});
test("stage suggestions need three distinct paired sets and never grant authority",()=>{
  const sample=number=>({number,groups:[{model:"demo",digest:"a",baseline:[{exact:true}],guided:[{exact:true}]}]});
  assert.equal(progression([1,1,1].map(sample),0)[0].next,null);
  assert.equal(progression([1,2,3].map(sample),0)[0].next,1);
  assert.equal(progression([1,2,3].map(sample),3)[0].next,null);
});
