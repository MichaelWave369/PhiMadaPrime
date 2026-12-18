import React,{useRef,useState} from "react";
import {inspectExperience} from "./ascendancy-experience.mjs";

export function ExperienceLedger({id,desk}){
  const [view,setView]=useState(null),[error,setError]=useState(""),[busy,setBusy]=useState(false);
  const pending=useRef(false);
  async function review(e){
    if(!e.nativeEvent.isTrusted||pending.current)return;
    pending.current=true;setBusy(true);setView(null);setError("");
    try{setView(await inspectExperience({store:localStorage,id,desk}));}
    catch(err){setError(err instanceof Error?err.message:"Transcript could not be verified.");}
    finally{pending.current=false;setBusy(false);}
  }
  return <details>
    <summary>Professional History · Experience Ledger</summary>
    <p>Only reviewed, exact, unassisted Academy worksheets count here. Each retained receipt counts once, even when it covers multiple courses. This history is not a current qualification, ANC balance, or permission to act.</p>
    <button type="button" onClick={review} disabled={busy}>Review retained experience</button>
    {busy&&<p role="status">Checking Academy evidence…</p>}
    {error&&<p role="alert">Experience unavailable: {error}</p>}
    {view&&<section aria-label="Retained experience">
      <p>{view.recorded} recorded · {view.withdrawn} withdrawn</p>
      {view.events.length===0?<p>No reviewed Academy experience retained.</p>:<ol>{[...view.events].reverse().map(x=>
        <li key={x.eventId}><details><summary>{x.state==="withdrawn"?"Withdrawn":"Recorded"} · {x.courses.join(", ")} · Set {x.set}</summary>
          <p>{x.profile.name} ({x.profile.role}) · {x.model.name} · <code>{x.model.digest}</code></p>
          <p>Curriculum {x.curriculum} · Stage {x.stage} · Exam <code>{x.exam}</code> · Review <code>{x.milestone}</code></p>
          <p>Event <code>{x.eventId}</code></p>
          {x.corrections.map(c=><p key={c.sha256}>Correction of {c.target}: {c.note} · <code>{c.sha256}</code></p>)}
        </details></li>)}</ol>}
      {view.transcriptHead&&<p>Snapshot from Academy transcript <code>{view.transcriptHead}</code>. Review again to refresh.</p>}
    </section>}
  </details>;
}
