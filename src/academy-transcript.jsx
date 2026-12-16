import React,{useEffect,useRef,useState} from "react";
import {invoke} from "@tauri-apps/api/core";
import {exercise,stages} from "./academy.mjs";
import {appendTranscript,canonical,examEvent,MAX_TRANSCRIPT_BYTES,readTranscript,restoreTranscript,snapshotEvents,transcriptKey} from "./academy-transcript.mjs";

export function AcademyTranscript({desk,worker,plan}){
  const [view,setView]=useState(null),[preview,prepare]=useState(null),[backup,setBackup]=useState(null);
  const [status,say]=useState(""),[busy,setBusy]=useState(false),[target,choose]=useState("");
  const [note,write]=useState(""),[approved,approve]=useState(false);
  const alive=useRef(true),pending=useRef(false),scope=useRef(null);
  scope.current={plan,worker};
  useEffect(()=>{alive.current=true;return()=>{alive.current=false;};},[]);
  const run=fn=>async e=>{
    if(!e.nativeEvent.isTrusted||pending.current)return;
    pending.current=true;setBusy(true);say("");
    try{await fn();}catch(err){if(alive.current)say(String(err));}
    finally{pending.current=false;if(alive.current)setBusy(false);}
  };
  const current=()=>readTranscript(localStorage,desk);
  // Bind the entire review, including capture and restore, to both the original
  // ledger string and the desk component lifetime. Web Locks serialize tabs.
  const locked=fn=>{
    if(!navigator.locks)throw Error("Transcript writing requires desktop Web Locks.");
    return navigator.locks.request(transcriptKey(desk),()=>{
      if(!alive.current)throw Error("Office closed.");
      return fn(()=>alive.current);
    });
  };
  async function capture(){
    prepare(null);setBackup(null);
    const snapshot=await current();
    const events=await snapshotEvents(localStorage,desk,worker,plan,snapshot.data);
    const history=await invoke("dream_sessions");
    const jobs=new Set(snapshot.data.events.filter(r=>r.event.kind==="exam").map(r=>r.event.source.job_id));
    let excluded=0;
    const bytes=new TextEncoder();
    let projected=bytes.encode(snapshot.raw??"").length+4096;
    // The provider returns newest-first; import in native receipt order.
    for(let i=1;i<=9;i++){
      const lab=await exercise(desk,worker,plan,i);
      for(const row of [...history].reverse().filter(r=>r.session_id?.startsWith(lab.code+"-"))){
        if(!alive.current)return;
        if(jobs.has(row.job_id))continue;
        if(row.outcome==="in_progress"||history.filter(h=>h.session_id===row.session_id).length!==1){excluded++;continue;}
        try{
          const bundle=await invoke("dream_recover",{jobId:row.job_id,educationWitness:true});
          const event=await examEvent(desk,worker,plan,i,row,bundle);
          projected+=bytes.encode(canonical(event)).length+200;
          if(projected<=MAX_TRANSCRIPT_BYTES){events.push(event);jobs.add(row.job_id);}
        }catch{excluded++;}
      }
    }
    if(projected>MAX_TRANSCRIPT_BYTES)throw Error("Capture would exceed the transcript limit. Back up and preserve this profile; nothing was changed.");
    if(alive.current){setView(snapshot);prepare({snapshot,events,planRef:plan,workerRef:worker});say(excluded+" incompatible or active attempts excluded.");}
  }
  async function save(){
    if(!preview||preview.planRef!==plan||preview.workerRef!==worker)throw Error("Plan or profile changed. Preview again.");
    // Compare again with native history so an interrupted/reused session cannot
    // pass merely because it was valid at the earlier preview.
    const events=preview.events;
    const history=events.some(e=>e.kind==="exam")?await invoke("dream_sessions"):[];
    for(const e of events.filter(e=>e.kind==="exam")){
      const related=history.filter(h=>h.session_id===e.source.session_id);
      if(related.length!==1||related[0].job_id!==e.source.job_id||related[0].outcome!==e.source.outcome)
        throw Error("Evidence changed since preview. Review it again.");
      const now=await invoke("dream_recover",{jobId:e.source.job_id,educationWitness:true});
      if(JSON.stringify(now)!==JSON.stringify(e.bundle))throw Error("Receipt changed since preview.");
    }
    const next=await locked(guard=>appendTranscript(localStorage,desk,preview.snapshot.raw,events,()=>guard()&&scope.current.plan===preview.planRef&&scope.current.worker===preview.workerRef));
    setView(next);prepare(null);say("Educational records retained.");
  }
  async function annotate(kind){
    if(!target||!note.trim()||!view)throw Error("Choose an entry and enter a reason.");
    if(kind==="milestone"&&!approved)throw Error("Confirm the human review first.");
    const next=await locked(guard=>appendTranscript(localStorage,desk,view.raw,[{kind,target,note:note.trim()}],guard));
    setView(next);write("");approve(false);say(kind==="correction"?"Correction appended; original evidence retained.":"Human milestone recorded. No qualification granted.");
  }
  async function exportFile(){
    const {raw}=await current();if(raw===null)throw Error("Nothing has been retained.");
    const url=URL.createObjectURL(new Blob([raw],{type:"application/json"}));
    const a=document.createElement("a");a.href=url;a.download="private-academy-desk-"+desk+".json";a.click();
    setTimeout(()=>URL.revokeObjectURL(url),1000);
    say("Backup download requested. Check the file before relying on it.");
  }
  const corrected=new Set(view?.data.events.filter(r=>r.event.kind==="correction").map(r=>r.event.target));
  return <details className="academy-results">
    <summary>Permanent Student · private transcript</summary>
    <p>Desk {desk} stays the same when its profile or model changes. Saving a transcript records observations only. No inferred skills, payroll or live work.</p>
    <fieldset disabled={busy}>
      <button onClick={run(async()=>{setView(await current());prepare(null);setBackup(null);choose("");})}>Read transcript</button>
      <button onClick={run(capture)}>Preview evidence capture</button>
      {preview&&<div>
        <p>{preview.events.length} new records · exact replies apply to the recorded model and exercise only.</p>
        <ul>{preview.events.map((e,i)=><li key={i}>{label(e)}</li>)}</ul>
        <button disabled={!preview.events.length||preview.planRef!==plan||preview.workerRef!==worker}
          onClick={run(save)}>Retain reviewed evidence</button>
        <button onClick={()=>prepare(null)}>Discard evidence preview</button>
      </div>}
      <button onClick={run(exportFile)}>Download private transcript backup</button>
      <label>Choose transcript backup<input type="file" accept=".json,application/json" onChange={run(async e=>{
        const f=e.target.files?.[0];setBackup(null);prepare(null);
        if(!f)return;
        if(f.size>MAX_TRANSCRIPT_BYTES)throw Error("Backup exceeds 3 MiB.");
        setBackup({raw:await f.text(),snapshot:await current()});say("Backup selected. Restore validates the entire file before writing.");
      })}/></label>
      {backup&&<button onClick={run(async()=>{
        const next=await locked(guard=>restoreTranscript(localStorage,desk,backup.snapshot.raw,backup.raw,guard));
        setView(next);setBackup(null);say("Backup restored as unsigned educational evidence.");
      })}>Restore selected backup</button>}
      {view&&<section>
        <p>{view.data.events.length} retained records · unsigned local history.</p>
        <ol>{view.data.events.map(({event,sha256})=><li key={sha256}>
          {label(event)}{(corrected.has(sha256)||event.kind==="milestone"&&corrected.has(event.target))?" · superseded; retained":""}
          <code>{sha256}</code>
          {event.kind==="exam"&&<details><summary>Prompt, reply and source receipt</summary>
            <p>Model fingerprint: <code>{event.model.digest}</code></p>
            <pre>{event.bundle.start.data.request.idea}</pre>
            <pre>{event.bundle.finish?.data?.proposal?.response??event.bundle.finish?.data?.error??"No recorded reply"}</pre>
            <p>Expected: {event.expected} · source {event.bundle.finish?.sha256??event.bundle.start.sha256}</p>
          </details>}
        </li>)}</ol>
        <label>Record to review<select value={target} onChange={e=>{choose(e.target.value);approve(false);}}>
          <option value="">Choose record</option>
          {view.data.events.filter(r=>["plan","exam","milestone"].includes(r.event.kind)&&!corrected.has(r.sha256))
            .map(r=><option key={r.sha256} value={r.sha256}>{label(r.event)} · {r.sha256.slice(0,8)}</option>)}
        </select></label>
        <label>Review reason<input maxLength={120} value={note} onChange={e=>{write(e.target.value);approve(false);}}/></label>
        <button disabled={!target||!note.trim()} onClick={run(()=>annotate("correction"))}>Append correction</button>
        <label><input type="checkbox" checked={approved} onChange={e=>approve(e.target.checked)}/>I reviewed this exact baseline result.</label>
        <button disabled={!target||!note.trim()||!approved} onClick={run(()=>annotate("milestone"))}>Approve educational milestone</button>
      </section>}
    </fieldset>
    <p role="status">{status}</p>
  </details>;
}

function label(e){
  switch(e.kind){
    case "profile":return "Profile · "+e.profile.name+" · "+e.profile.role;
    case "plan":return "Stage · "+stages[e.curriculum.config.stage][0]+" · "+e.curriculum.courseIds.join(" + ")+" · "+e.origin;
    case "exam":return e.arm+" set "+e.set+" · "+e.model.name+" · "+e.model.digest.slice(0,12)+" · "+
      (e.result==="exact"?(e.arm==="guided"?"instruction-assisted exact":"exact on this exercise"):"unverified competence ("+e.result+")");
    case "milestone":return "Recorded operator review (unsigned) · "+e.note+" · "+e.target.slice(0,12);
    default:return "Correction · "+e.note+" · "+e.target.slice(0,12);
  }
}
