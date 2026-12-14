import React,{useState} from "react";
import {rehearse} from "./rehearsal.mjs";
import "./rehearsal.css";

export function Rehearsal({close}){
  const [report,show]=useState(null),[busy,lock]=useState(false);
  async function run(e){
    if(!e.nativeEvent.isTrusted||busy)return;
    lock(true);show(null);
    try{show(await rehearse());}finally{lock(false);}
  }
  return <section className="mission rehearsal" aria-label="Dress rehearsal">
    <small>OFFICE LAB　 /　 SYNTHETIC ONLY</small>
    <h2>Operation Dress Rehearsal</h2>
    <p>Test a twelve-desk project with scripted replies and temporary records. No models, saved tasks or sponsor decisions are used. Leaving discards the report.</p>
    <button className="gold" disabled={busy} onClick={run}>{busy?"Testing…":report?"Repeat rehearsal":"Run rehearsal"}</button>{" "}
    <button onClick={close}>Return to mission prep</button>
    <p role="status">{report?report.outcome==="passed"?"Simulation passed":"Simulation held":busy?"Checking simulated records…":"Waiting for you to start."} · Live readiness not assessed</p>
    {report&&<>
      <div className="dr-summary">
        <div><strong>{report.checks.length} / 12</strong> Checks passed</div>
        <div><strong>{report.desks?.length??0} / 12</strong> Completed desk chains</div>
        <div><strong>None</strong> Execution authority</div>
      </div>
      {report.failure&&<p role="alert">{report.failure}</p>}
      <ol>{report.checks.map(c=><li key={c.title}><b>{c.title}</b><span>{c.detail}</span></li>)}</ol>
      {report.desks&&<details><summary>Desk findings and peer challenges</summary>
        {report.desks.map(d=><article key={d.desk}><b>{d.desk} · {d.role} · {d.position}</b>
          <p>{d.finding}</p><small>Reviewer {d.reviewer} · {d.resolution}</small></article>)}
      </details>}
      <details><summary>Copyable synthetic report</summary>
        <textarea aria-label="Synthetic report" readOnly rows={12} onFocus={e=>e.target.select()} value={JSON.stringify(report,null,2)}/>
      </details>
      <p>Windows, hardware, live inference and all nine acceptance gates remain untested by this exercise.</p>
    </>}
  </section>;
}
