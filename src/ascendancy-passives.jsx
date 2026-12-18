import React,{useLayoutEffect,useRef,useState} from "react";
import {inspectPassives,MAX_AGE_DAYS} from "./ascendancy-passives.mjs";

export function PassiveTree({desk,worker,pin,inventoryConfirmed}){
  const mounted=useRef(false),running=useRef(false);
  const [busy,wait]=useState(false),[report,show]=useState(null),[error,fail]=useState("");
  useLayoutEffect(()=>{mounted.current=true;return()=>{mounted.current=false;};},[]);
  async function refresh(e){
    if(!e.nativeEvent.isTrusted||running.current)return;
    running.current=true;wait(true);show(null);fail("");
    try{
      const current=await inspectPassives({store:localStorage,desk,profile:worker,pin,inventoryConfirmed,asOf:Date.now()});
      if(mounted.current)show(current);
    }catch{if(mounted.current)fail("Academy evidence could not be validated. No skill status was issued. Refresh to try again.");}
    finally{running.current=false;if(mounted.current)wait(false);}
  }
  return <details>
    <summary>Passive Skill Tree</summary>
    <p>Current model evidence follows the active loadout plan, not the character. Check installed inventory to confirm that exact pin. Model swaps preserve history, not credit.</p>
    <button type="button" disabled={busy} onClick={refresh}>Review retained skill evidence</button>
    {error&&<p role="status">{error}</p>}
    {report&&<section aria-label="Passive skill evidence">
      <p>Academy worksheet scope only · No execution authority · Snapshot {new Date(report.asOf).toLocaleString()}</p>
      <p>{report.pin?report.pin.name+(report.inventoryConfirmed?" · reported exact tag match":" · not confirmed by inventory"):"No active model plan."} {" "}Two distinct exact baseline sets with recorded human milestones, within {MAX_AGE_DAYS} days, are required for worksheet verification.</p>
      <ul className="ascendancy-passives">{report.nodes.map(n=><li key={n.id}>
        <details>
          <summary><strong>{n.label}</strong> · {n.state}</summary>
          <p>{n.requires.length?"Prerequisites: "+n.requires.map(id=>report.nodes.find(x=>x.id===id).label).join(", ")+".":"Root skill."}
            {n.blockedBy.length?" Still needed: "+n.blockedBy.map(id=>report.nodes.find(x=>x.id===id).label).join(", ")+".":""}</p>
          {n.course===null?<p>Pathway only. No qualification evidence contract.</p>:<p>{n.credit.length} current qualifying worksheet sets · {n.historyCount} historical attempts</p>}
          {!!n.credit.length&&<ul>{n.credit.map(r=><li key={r.exam}>Current set {r.set} · exam <code>{r.exam}</code> · milestone <code>{r.milestone}</code></li>)}</ul>}
          {!!n.recent.length&&<ul>{n.recent.map(r=><li key={r.exam}>Historical set {r.set} · {r.arm} · {r.result} · {r.model.name}
            {r.corrected?" · corrected":""}{r.reviewWithdrawn?" · milestone withdrawn":""}
            {" · "}exam <code>{r.exam}</code></li>)}</ul>}
        </details>
      </li>)}</ul>
    </section>}
  </details>;
}
