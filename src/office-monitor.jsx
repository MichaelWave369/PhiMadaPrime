import React,{useState,useEffect} from "react";
import {invoke} from "@tauri-apps/api/core";

const mb=n=>Number.isFinite(n)?Math.round(n/1048576)+" MiB":"unknown";
export function OfficeMonitor(){
  const [watch,setWatch]=useState(false),[state,setState]=useState(null);
  useEffect(()=>{
    if(!watch)return;
    let alive=true,timer;
    async function sample(){
      const readings=await Promise.allSettled(["native_job_status","native_residents","native_telemetry"].map(cmd=>invoke(cmd)));
      if(!alive)return;
      const [jobs,resident,vitals]=readings.map(x=>x.status==="fulfilled"?x.value:null);
      setState({jobs,resident,host:vitals?.telemetry?.host,at:new Date().toLocaleTimeString()});
      timer=setTimeout(sample,3000);
    }
    void sample();
    return ()=>{alive=false;clearTimeout(timer);};
  },[watch]);
  return <section className="signal-feed local-watch">
    <h3>Office monitor</h3>
    <p>One inference slot · no automatic queue or dispatch</p>
    <button type="button" className="refresh-button" onClick={()=>{setState(null);setWatch(v=>!v);}}>{watch?"Stop monitoring":"Monitor local runtime"}</button>
    {!watch&&<small>Samples the Office job, Ollama and configured PhiVital service every three seconds.</small>}
    {watch&&!state&&<p>Checking local providers…</p>}
    {watch&&state&&<>
      <p>Sample at {state.at}</p>
      <p>{!state.jobs?"Slot status unavailable":state.jobs.active?"Busy · "+state.jobs.active.lane:"Slot available"}</p>
      {state.jobs?.last_receipt&&<p>Last · {state.jobs.last_receipt.outcome}</p>}
      <p>CPU {state.host?.cpu_percent==null?"unknown":state.host.cpu_percent.toFixed(1)+"%"} · free RAM {mb(state.host?.memory_available_bytes)}</p>
      <small>Ollama residency</small>
      {state.resident?.map(r=><p key={r.digest+r.name}>{r.name} · VRAM {mb(r.size_vram)} / model {mb(r.size)}</p>)}
      {!state.resident?.length&&<p>{state.resident?"No models reported":"Ollama unavailable"}</p>}
      <small>GPU usage unknown. GPU and NPU scheduling unqualified.</small>
    </>}
  </section>;
}
