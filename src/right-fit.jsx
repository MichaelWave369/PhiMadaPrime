import React,{useState} from "react";
import {invoke} from "@tauri-apps/api/core";
import {jobs} from "./mission.mjs";
import {roster} from "./right-fit.mjs";

export function RightFit({model,models,readProfile,close}){
  const [other,pick]=useState(""),[report,show]=useState(null);
  const [busy,setBusy]=useState(false),[error,warn]=useState("");
  async function review(e){
    if(!e.nativeEvent.isTrusted||busy)return;
    setBusy(true);show(null);warn("");
    try{
      const inventory=await invoke("native_local_models");
      const history=await invoke("dream_sessions");
      show(await roster([model,models[other]],inventory,readProfile,history,
        jobId=>invoke("dream_recover",{jobId}),localStorage));
    }catch{warn("Refresh local models in Aptitude and check Dream Desk history.");}
    finally{setBusy(false);}
  }
  return <section className="mission breath" aria-label="Right Fit">
    <small>PERSONNEL　 /　 SPONSOR REVIEW</small>
    <h2>Operation Right Fit</h2>
    <button disabled={busy} onClick={close}>Return to Aptitude</button>
    <p>Compare {model.name} across twelve desks against</p>
    <select aria-label="Other candidate" value={other} disabled={busy} onChange={e=>{pick(e.target.value);show(null);warn("");}}>
      <option value="">Choose second model</option>
      {models.map((m,i)=>m.digest!==model.digest&&<option key={i} value={i}>{m.name}</option>)}
    </select>
    <button className="gold" disabled={busy||!other} onClick={review}>{busy?"Checking…":"Review twelve desks"}</button>
    <p>Checks local inventory and latest saved pairs. No generation or assignment. A suggestion needs 6/8 or better, a two-point lead and credit on every criterion. One exercise per desk. Refresh after changes.</p>
    {error&&<p role="alert">{error}</p>}
    {report&&<>
      <h3>{report.desks.filter(d=>d.suggestion).length} / 12 suggested · awaiting human review</h3>
      {report.desks.map(d=><article key={d.desk} className="shift-budget">
        <small>Desk {d.desk} · {d.worker} · {jobs[d.desk-1][0]}</small>
        <strong>{d.suggestion||"Hold"} · {d.reason}</strong>
        {d.scores?.map(s=><div key={s.finish}><b>{s.model} · {s.points}/8</b>
          <p>Review gaps · {s.gaps.join(" · ")||"None"}</p>
          <details><summary>Strengths and receipt</summary><p>{s.strengths.join(" · ")||"No full marks"}</p><code>{s.finish}</code></details>
        </div>)}
      </article>)}
      <details><summary>Private roster snapshot</summary><textarea readOnly rows={10} value={JSON.stringify(report,null,2)}/></details>
    </>}
  </section>;
}
