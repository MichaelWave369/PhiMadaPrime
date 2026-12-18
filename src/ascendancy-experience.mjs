// A deterministic read-only projection. Academy owns persistence and integrity.
import {readTranscript,transcriptKey} from "./academy-transcript.mjs";
import {PERSONNEL} from "./office-themes.mjs";

const schema="phimada.ascendancy.experience.v1";

export async function inspectExperience({store,id,desk}){
  if(!Number.isInteger(desk)||PERSONNEL[desk-1]?.slot!==desk||PERSONNEL[desk-1].id!==id)throw Error("Desk identity mismatch.");
  const {raw,data}=await readTranscript(store,desk);
  if(store.getItem(transcriptKey(desk))!==raw)throw Error("Transcript changed. Refresh professional history.");
  const exams=new Map(),corrections=new Map(),entries=new Map();
  for(const {event,sha256} of data.events){
    if(event.kind==="exam")exams.set(sha256,event);
    if(event.kind==="correction")corrections.set(event.target,{sha256,note:event.note});
    if(event.kind!=="milestone")continue;
    // Transcript validation checks that this is a unique reviewed exact baseline
    // and rejects reused job IDs, sessions and finish receipts.
    const exam=exams.get(event.target);
    const finish=exam.bundle.finish.sha256;
    const eventId="academy-workbook-v1:"+id+":"+finish;
    if(entries.has(eventId))throw Error("Duplicate experience event.");
    entries.set(eventId,{
      eventId,source:"academy-worksheet",profile:{...exam.profile},model:{...exam.model},
      curriculum:exam.curriculum.version,courses:[...exam.curriculum.courseIds],
      stage:exam.curriculum.config.stage,set:exam.set,jobId:exam.source.job_id,
      receipt:finish,exam:event.target,milestone:sha256
    });
  }
  const events=[...entries.values()].map(e=>{
    const changes=[["exam",corrections.get(e.exam)],["milestone",corrections.get(e.milestone)]]
      .filter(([,change])=>change).map(([target,change])=>({target,...change}));
    return {...e,state:changes.length?"withdrawn":"recorded",corrections:changes};
  });
  return {schema,authority:"none",id,desk,transcriptHead:data.events.at(-1)?.sha256??null,
    recorded:events.filter(e=>e.state==="recorded").length,
    withdrawn:events.filter(e=>e.state==="withdrawn").length,events};
}
