import {briefs,relay} from "../src/mission.mjs";
import {fixture} from "./peer-fixture.mjs";

export function project(){
  const f=fixture();
  f.tasks.length=0;
  function add(desk,brief,model){
    const {task,record}=f.add(desk,brief,"Synthetic passage PRIVATE");
    const b=f.bundles[record.jobId];
    record.digest=b.finish.sha256=f.tasks.length.toString(16).padStart(64,"0");
    b.start.data.request.settings.digest=b.finish.data.proposal.observed_model_digest=model.repeat(64);
    return {task,record};
  }
  for(const [i,brief] of briefs.entries()){
    const src=add(i+1,brief,"a"),to=(i+1)%12+1;
    add(to,relay(src.task,src.record,"Synthetic passage PRIVATE","Synthetic passage","Challenge this",to),"b");
  }
  return {head:"c".repeat(64),...f};
}
