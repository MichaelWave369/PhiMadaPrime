import React,{useEffect,useState} from "react";
import {ledgerKey,money} from "./payroll.mjs";
import {inspectAnc} from "./ascendancy-anc.mjs";

export function AscendancyAnc({id,desk,openPayroll}){
  const [report,show]=useState(null),[notice,say]=useState("");
  useEffect(()=>{
    const invalidate=e=>{
      if(e.key===null||e.key===ledgerKey){show(null);say("Payroll changed. Review the latest balances.");}
    };
    window.addEventListener("storage",invalidate);
    return ()=>window.removeEventListener("storage",invalidate);
  },[]);
  function review(e){
    if(!e.nativeEvent.isTrusted)return;
    say("");show(null);
    try{show(inspectAnc({store:localStorage,id,desk}));}
    catch{say("Payroll ledger could not be validated. No balance is shown.");}
  }
  return <details>
    <summary>ANC · Development Budget</summary>
    <p>Local simulation. No cash value, transfers, or execution permissions. Experience does not earn ANC. Education and compute allocations are recorded by First Paycheck; this view cannot spend or reserve them.</p>
    <button type="button" onClick={review}>Review recorded ANC</button>{" "}
    {openPayroll&&<button type="button" onClick={e=>{if(e.nativeEvent.isTrusted)openPayroll();}}>Open First Paycheck</button>}
    {notice&&<p role="status">{notice}</p>}
    {report&&<section aria-label="Recorded ANC balances">
      <p>Desk {desk} · {report.verified} approved of {report.decisions} recorded decisions</p>
      <dl>
        <dt>Available</dt><dd>{money(report.available)}</dd>
        <dt>Education allocation</dt><dd>{money(report.education)}</dd>
        <dt>Compute allocation</dt><dd>{money(report.compute)}</dd>
        <dt>Lifetime issued</dt><dd>{money(report.lifetime)}</dd>
      </dl>
      {!report.ledgerPresent&&<p>No local payroll ledger yet.</p>}
      {report.recent.length===0?<p>No payroll decisions for this desk.</p>:<details>
        <summary>Latest recorded decisions · {report.recent.length}</summary>
        <ul>{report.recent.map(x=><li key={x.task}>{x.activity} · {x.passed?"Approved":"Declined"} · {money(x.amount)}
          {" · "}{x.at===null?"Time unavailable":new Date(x.at).toLocaleString()} · <code>{x.finish}</code></li>)}</ul>
      </details>}
    </section>}
  </details>;
}
