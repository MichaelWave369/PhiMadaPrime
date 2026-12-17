import React,{useEffect,useRef,useState} from "react";
import {invoke} from "@tauri-apps/api/core";
import {OBSERVATION_TTL_MS,inspectLocalObservation} from "./ironbridge-observation.mjs";

const gib=value=>(value/(2**30)).toFixed(2)+" GiB";
export function IronBridgeLocalObservation(){
  const [sample,show]=useState(null),[notice,say]=useState(""),[busy,lock]=useState(false);
  const alive=useRef(false),pending=useRef(false),timer=useRef(null),visibilityEpoch=useRef(0);
  useEffect(()=>{
    alive.current=true;
    const hide=()=>{
      if(document.visibilityState!=="visible"){
        visibilityEpoch.current++;clearTimeout(timer.current);show(null);say("Local observation cleared. Read again when needed.");
      }
    };
    document.addEventListener("visibilitychange",hide);
    return ()=>{alive.current=false;clearTimeout(timer.current);document.removeEventListener("visibilitychange",hide);};
  },[]);
  async function observe(e){
    if(!e.nativeEvent.isTrusted||pending.current)return;
    pending.current=true;lock(true);show(null);say("");clearTimeout(timer.current);
    const start=performance.now(),entry=visibilityEpoch.current;
    try{
      const row=await invoke("native_ironbridge_observe");
      const v=inspectLocalObservation(row,performance.now()-start);
      if(alive.current&&entry===visibilityEpoch.current&&document.visibilityState==="visible"){
        show(v);say(v.status==="HOLD_MISSING"?"Local observation incomplete. Hold.":"Local CPU and RAM observation only. Admission remains on hold.");
        timer.current=setTimeout(()=>{
          if(alive.current){show(null);say("Local observation expired. Read again if needed.");}
        },Math.max(0,OBSERVATION_TTL_MS-(performance.now()-start)));
      }
    }catch{
      if(alive.current&&entry===visibilityEpoch.current)say("Local observation unavailable or stale. Hold.");
    }finally{pending.current=false;if(alive.current)lock(false);}
  }
  return <section aria-label="IronBridge local resource observation">
    <h3>Local resource observation · read only</h3>
    <p>Separate from the synthetic fixtures. This reads only an OS parallelism estimate and, on Windows, physical memory. It does not check runner, disk, GPU, NPU, or CPU load. No job is eligible from this view.</p>
    <button type="button" disabled={busy} onClick={observe}>Read local IronBridge resources</button>
    {sample&&<dl aria-label="Current local resource sample">
      <dt>Platform</dt><dd>{sample.platform==="windows"?"Windows":"Other OS"} · {sample.arch}</dd>
      <dt>Available parallelism estimate</dt><dd>{sample.availableParallelism??"Unavailable"}</dd>
      <dt>Physical RAM available / total</dt><dd>{sample.ram?gib(sample.ram.free_bytes)+" / "+gib(sample.ram.total_bytes):"Unavailable"}</dd>
    </dl>}
    <p role="status">{notice}</p>
  </section>;
}
