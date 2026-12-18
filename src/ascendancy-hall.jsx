import React,{useRef,useState} from "react";
import {inspectHall} from "./ascendancy-hall.mjs";

export function AscendancyHall({id,desk,worker,pin,inventoryConfirmed}){
  const [report,show]=useState(null),[error,fail]=useState(false),[busy,wait]=useState(false);
  const pending=useRef(false);
  async function review(e){
    if(!e.nativeEvent.isTrusted||pending.current)return;
    pending.current=true;show(null);fail(false);wait(true);
    try{show(await inspectHall({store:localStorage,id,desk,profile:worker,pin,inventoryConfirmed,asOf:Date.now()}));}
    catch{fail(true);}
    finally{pending.current=false;wait(false);}
  }
  return <details>
    <summary>Ascendancy Hall</summary>
    <p>Review advanced and hybrid paths for this desk. Verified here means Academy foundation only. Independent professional qualification is not established, and nothing changes the desk’s role or permissions.</p>
    <button type="button" onClick={review} disabled={busy}>Review profession paths</button>
    {busy&&<p role="status">Checking prerequisites…</p>}
    {error&&<p role="alert">Academy evidence could not be validated. No path status was issued.</p>}
    {report&&<section aria-label="Profession paths">
      <p>{report.start} · {report.pin?.name??"No active model plan"} · Snapshot {new Date(report.asOf).toLocaleString()}</p>
      <ul>{report.paths.map(p=><li key={p.id}><details>
        <summary>{p.title} · {p.kind} · {p.status}</summary>
        <p>Starting class: {p.classes.join(" or ")}. Each skill requires its own two worksheet receipts; one receipt cannot fill two slots.</p>
        <ul>{p.skills.map(n=><li key={n.id}>{n.label} · {n.state}</li>)}</ul>
        {p.evidence.length>0&&<ul>{p.evidence.map(x=><li key={x.exam}>
          {x.skill} · set {x.set} · exam <code>{x.exam}</code> · review <code>{x.milestone}</code>
        </li>)}</ul>}
      </details></li>)}</ul>
    </section>}
  </details>;
}
