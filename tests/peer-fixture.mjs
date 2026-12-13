import {relay} from "../src/mission.mjs";
export function fixture(){
  const tasks=[],bundles={};
  function add(desk,brief,response){
    const n=tasks.length+1,id="task-"+n,jobId="job-"+n,digest=String(n).repeat(64);
    const model="local-test",pin="b".repeat(64),role="gaia";
    const record={kind:"replied",jobId,digest};
    const task={desk,brief,role,id,worker:"Worker "+desk,stage:"queued",created:n,history:[{at:n,change:record}]};
    tasks.push(task);
    bundles[jobId]={schema:"phimada.dream-desk.portable.v1",authority:"none",
      start:{sha256:pin,data:{job_id:jobId,request:{model,role,session_id:id,idea:brief,settings:{digest:pin,prior:[],conversation:false,instructions:""}}}},
      finish:{sha256:digest,data:{start_sha256:pin,admission:{lane:"ollama",job_id:jobId,outcome:"succeeded",cancel_requested:false},
        proposal:{model,role,completion:"STOP_REPORTED",dispatch_authority:false,merge_authority:false,
          observed_model_digest:pin,classification:"OLLAMA_RESPONSE_UNVERIFIED_PROPOSAL",response}}}};
    return {task,record};
  }
  const text="Use a single backup. HIDDEN_SOURCE";
  const source=add(1,"Draft a sample policy.",text);
  const peer=add(2,relay(source.task,source.record,text,"Use a single backup.","What would break?\nSuggest a test.",2),
    "One copy can fail. HIDDEN_REVIEW");
  return {source,peer,add,tasks,bundles,recover:async id=>bundles[id]};
}
