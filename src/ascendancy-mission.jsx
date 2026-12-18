import React,{useEffect,useRef,useState} from "react";
import {invoke} from "@tauri-apps/api/core";
import {inspectMissionFit,MISSION_FIT_TEMPLATES} from "./ascendancy-mission.mjs";

export default function AscendancyMission({readProfile}){
  const [templateId,choose]=useState(MISSION_FIT_TEMPLATES[0].id);
  const [report,show]=useState(null),[notice,say]=useState(""),[busy,wait]=useState(false);
  const pending=useRef(false),alive=useRef(false),version=useRef(0);
  useEffect(()=>{
    alive.current=true;
    const clear=()=>{version.current++;show(null);say("Local data changed. Review again.");};
    window.addEventListener("storage",clear);
    return ()=>{alive.current=false;window.removeEventListener("storage",clear);};
  },[]);
  async function review(e){
    if(!e.nativeEvent.isTrusted||pending.current)return;
    pending.current=true;show(null);say("");wait(true);
    const started=version.current;
    try{
      const inventory=await invoke("native_staffing_inventory");
      if(!alive.current||started!==version.current)return;
      const value=await inspectMissionFit({store:localStorage,readProfile,inventory,templateId,asOf:Date.now()});
      if(alive.current&&started===version.current)show(value);
    }catch(err){if(alive.current&&started===version.current)say(err instanceof Error?err.message:"Mission review unavailable.");}
    finally{pending.current=false;if(alive.current)wait(false);}
  }
  const only=report?.rows.flatMap(row=>row.sets.filter(s=>s.state==="Worksheet match only").map(s=>({row,s})))??[];
  return <details>
    <summary>ΦAscendancy · Mission Fit</summary>
    <p>Compare saved desk loadouts for an advisory template. Inventory is read only when you review. This screen does not create a mission, assign a desk, switch equipment, reserve resources, or run a model.</p>
    <label>Mission fit template<select value={templateId} disabled={busy}
      onChange={e=>{choose(e.target.value);show(null);say("");}}>
      {MISSION_FIT_TEMPLATES.map(x=><option key={x.id} value={x.id}>{x.label}</option>)}
    </select></label>
    <button type="button" disabled={busy} onClick={review}>Review desk and loadout fit</button>
    {busy&&<p role="status">Reviewing the current local snapshot…</p>}
    {notice&&<p role="alert">{notice}</p>}
    {report&&<section aria-label="Advisory mission fit">
      <p>Admission on hold · Guardian required · Runtime memory and reservations not verified.</p>
      <p>{report.template.label} · one proposed worker maximum · {new Date(report.asOf).toLocaleString()}</p>
      <p>Advisory gem chain: {report.composition.stages.map(g=>g.name).join(" → ")}</p>
      <h4>Worksheet matches for review</h4>
      {only.length===0?<p>No reviewable worksheet match.</p>:<ul>{only.map(({row,s})=>
        <li key={row.id+":"+s.index}>Desk {row.desk} · {row.name} · Set {s.index===0?"I":"II"} ({s.active?"active plan":"standby plan"}) · {s.pin.name}</li>
      )}</ul>}
      <details><summary>All desks and evidence gaps</summary><ol>{report.rows.map(row=>
        <li key={row.id}><details><summary>{row.name} · {row.id}</summary>
          <p>Current staffing: {row.staffing?.name??"Unassigned"}{row.locked?" (locked)":""}</p>
          {row.hold&&<p>{row.hold}</p>}
          <ul>{row.sets.map(s=><li key={s.index}>
            Set {s.index===0?"I":"II"} · {s.label} · {s.state}
            {s.pin&&<> · {s.pin.name} · <code>{s.pin.digest}</code></>}
            {s.evidence.length>0&&<ul>{s.evidence.map(x=><li key={x.id}>{x.label} · {x.state}
              {x.receipts.map(r=><p key={r.exam}>Exam <code>{r.exam}</code> · review <code>{r.milestone}</code></p>)}
            </li>)}</ul>}
          </li>)}</ul>
        </details></li>)}
      </ol></details>
    </section>}
  </details>;
}
