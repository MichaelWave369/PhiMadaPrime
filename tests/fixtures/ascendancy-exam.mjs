import {createHash} from "node:crypto";
import {exercise} from "../../src/academy.mjs";
import {examEvent} from "../../src/academy-transcript.mjs";

// Synthetic worksheet and native receipt bytes for cross-rung tests only.
const uuid=n=>"00000000-0000-0000-0000-"+String(n).padStart(12,"0");
const seal=data=>{const raw=JSON.stringify(data);return [{data,sha256:createHash("sha256").update(raw).digest("hex")},raw];};
export async function fixtureExam(n,set,{profile,pin,config,asOf,guided=false,time=asOf-1000,reply,digest=pin.digest}){
  const lab=await exercise(1,profile,config,set), model=pin.name;
  const session_id=lab.code+"-"+(guided?"a":"b")+"000-0000-0000-"+String(n).padStart(12,"0");
  const source={job_id:uuid(n),session_id,model,outcome:"succeeded"};
  const [start,start_json]=seal({job_id:source.job_id,requested_unix_ms:asOf-5000,request:{session_id,model,role:lab.role,idea:lab.idea,
    mode:"automatic",output_tokens:2048,settings:{conversation:true,prior:[],digest,instructions:guided?lab.instructions:"",
      context:8192,temperature_tenths:0}}});
  const [finish,finish_json]=seal({start_sha256:start.sha256,
    admission:{schema:"phimada.admission.receipt.v1",job_id:source.job_id,lane:"ollama",outcome:source.outcome,cancel_requested:false,recorded_unix_ms:time},
    proposal:{model,role:lab.role,response:reply??lab.answer,observed_model_digest:digest,requested_tokens:2048,
      dispatch_authority:false,merge_authority:false,completion:"STOP_REPORTED",classification:"OLLAMA_RESPONSE_UNVERIFIED_PROPOSAL",
      runtime:{provider:"ollama_loopback",mode:"automatic",requested_context_tokens:8192}}});
  return examEvent(1,profile,config,set,source,{start,finish,schema:"phimada.dream-desk.portable.v1",authority:"none",
    education_witness:{start_json,finish_json}});
}
