import React,{useEffect,useRef,useState} from "react";
import vectors from "../tests/fixtures/ironbridge-ib01-vectors.json?raw";
import {dashboardCases,reviewDashboardFixture} from "./ironbridge-dashboard.mjs";
import {IronBridgeLocalObservation} from "./ironbridge-observation.jsx";

const wrap={overflowWrap:"anywhere",whiteSpace:"pre-wrap"};
const holds={public_or_unapproved_execution_repo:"Public or unapproved execution repository",telemetry_missing:"No fixture observation",
  telemetry_stale_or_future:"Fixture observation outside its freshness window",competing_simulated_lease:"Another simulated reservation",
  budget_over_ceiling:"Budget exceeds the fixture policy limit",resource_unknown:"Fixture resource value unknown"};
const phaseLabels={READY_FOR_REVIEW:"Ready for review only",HOLD:"Policy hold",SIMULATED_SUCCESS:"Simulated result only",UNKNOWN:"Unresolved. No resume."};
const eventLabels={preview:"Preview",review:"Recorded fixture review",reserve:"Recorded simulated reservation",
  simulate_start:"Recorded simulated start",finish:"Recorded simulated outcome",restart:"Recorded fixture restart"};
const statusLabels={APPROVED_SIMULATED:"Simulated approval",RESERVED_SIMULATED:"Simulated reservation",RUNNING_SIMULATED:"Simulated running state",
  RECOVERY_HOLD:"Recovery hold",...phaseLabels};
const readable=id=>id.replaceAll("_"," ").toLowerCase();
const showValue=x=>x===null||x===undefined?"Unknown":String(x);
function Snapshot({report:r}){
  return <section aria-label="IronBridge fixture evidence">
    <h3>{r.mode==="preview"?"Fixture preview":"Verified fixture replay"}</h3>
    <p>{phaseLabels[r.phase]??readable(r.phase)}{r.unresolved?" A simulated reservation remains held.":""}</p>
    <h4>Node and resource preview</h4>
    <p>Recorded synthetic inputs only · age {showValue(r.node?.age_ms)} ms in fixture time. No WaveLab telemetry collected.</p>
    <ul>
      <li>CPU {showValue(r.node?.cpu?.logical)} logical · budget {r.budget.cpu} vCPU</li>
      <li>RAM {showValue(r.node?.ram?.free)} MiB sample free · budget {r.budget.ram_mib} MiB</li>
      <li>Disk {showValue(r.node?.disk?.free)} MiB sample free · budget {r.budget.disk_mib} MiB</li>
      <li>GPU and NPU availability not verified</li>
    </ul>
    {r.policy?.reasons.length>0&&<ul aria-label="IronBridge policy holds">
      {r.policy.reasons.map(reason=><li key={reason}>{holds[reason]??readable(reason)}</li>)}
    </ul>}
    <p>Recipe {r.recipe.id} v{r.recipe.version} · desk {r.desk.number} · {readable(r.executionTarget)} target</p>
    <p>XI reference: synthetic identifier only. ANC: no payable reward. Authority: none.</p>
    <details>
      <summary>Exact fixture pins</summary>
      <pre style={wrap}>{JSON.stringify({plan:r.policy?.plan_sha256,profile:r.desk.profile,pins:r.pins,
        reference:r.reference,vector_sha256:r.vectorSha,trace_sha256:r.traceSha,expected_replay_head:r.expectedHead},null,2)}</pre>
    </details>
    {r.mode==="replay"&&<>
      <h4>Recorded rehearsal events</h4>
      <ol aria-label="IronBridge replay events">{r.events.map(event=><li key={event.sha256}>
        {eventLabels[event.action]??readable(event.action)} · {statusLabels[event.status]??readable(event.status)}
        {event.reason?" · "+readable(event.reason):""}
      </li>)}</ol>
      <p>Verified rehearsal head <code data-ironbridge-head style={wrap}>{r.head}</code></p>
    </>}
  </section>;
}
function Dashboard(){
  const [selected,setSelected]=useState(""),[result,show]=useState(null),[notice,say]=useState(""),[busy,setBusy]=useState(false);
  const live=useRef(false),request=useRef(0),pending=useRef(false);
  useEffect(()=>{live.current=true;return()=>{live.current=false;request.current++;};},[]);
  function clear(message){
    request.current++;pending.current=false;setBusy(false);show(null);say(message);
  }
  async function review(mode,e){
    if(!e.nativeEvent.isTrusted||pending.current||!selected||(mode==="replay"&&result?.scenario!==selected))return;
    const token=++request.current,current=()=>live.current&&request.current===token;
    pending.current=true;setBusy(true);show(null);say("");
    try{
      const r=await reviewDashboardFixture(vectors,selected,mode);
      if(current()){show(r);say(mode==="preview"?"Fixture preview ready. Nothing ran.":"Fixture replay verified. Nothing ran.");}
    }catch{
      if(current())say("IronBridge fixture verification refused. Nothing ran.");
    }finally{
      if(current()){pending.current=false;setBusy(false);}
    }
  }
  return <section aria-label="IronBridge offline dashboard">
    <p>No runner connection in this dashboard. It cannot dispatch, register a runner, or record an approval.</p>
    <fieldset>
      <legend>IronBridge synthetic fixtures</legend>
      <label htmlFor="ironbridge-fixture">IronBridge fixture</label> <select id="ironbridge-fixture" value={selected} onChange={e=>{setSelected(e.target.value);clear("");}}>
        <option value="">Choose a rehearsal</option>
        {Object.entries(dashboardCases).map(([id,label])=><option key={id} value={id}>{label}</option>)}
      </select>
      <button type="button" disabled={!selected||busy} onClick={e=>review("preview",e)}>Preview IronBridge fixture</button>
      <button type="button" disabled={!result||busy} onClick={e=>review("replay",e)}>Replay IronBridge fixture</button>
      <button type="button" onClick={()=>{setSelected("");clear("IronBridge preview cleared.");}}>Reset IronBridge preview</button>
    </fieldset>
    {result&&<Snapshot report={result}/>}
    <p role="status">{notice}</p>
  </section>;
}
export default function IronBridgePanel(){
  const [open,setOpen]=useState(false);
  return <details onToggle={e=>setOpen(e.currentTarget.open)}>
    <summary>IronBridge · offline rehearsal</summary>
    {open&&<><IronBridgeLocalObservation/><Dashboard/></>}
  </details>;
}
