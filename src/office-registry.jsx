import React,{useEffect,useState} from "react";
import {invoke} from "@tauri-apps/api/core";
import {nativeOffice} from "./native-planning.jsx";
const readable=s=>String(s??"not available").replaceAll("_"," ");
const pretty=v=>JSON.stringify(v,null,2);
const safeLabel=s=>readable(s).slice(0,300);

export function OfficeRegistry(){
  const [registry,setRegistry]=useState(null),[jobs,setJobs]=useState(null);
  const [serve,setServe]=useState(null),[telemetry,setTelemetry]=useState(null),[stream,setStream]=useState(null);
  const [busy,setBusy]=useState(false),[notice,setNotice]=useState("Loading local registry…");
  useEffect(()=>{
    if(!nativeOffice)return;
    let active=true;
    Promise.allSettled([invoke("native_registry",{refresh:false}),invoke("native_job_status")]).then(([models,status])=>{
      if(!active)return;
      if(models.status==="fulfilled"){setRegistry(models.value);setNotice("Saved evidence loaded. No provider was contacted.");}
      else setNotice(String(models.reason));
      if(status.status==="fulfilled")setJobs(status.value);
    });
    return ()=>{active=false;};
  },[]);
  if(!nativeOffice)return null;
  async function action(command,args,save,label){
    if(busy)return;
    setBusy(true);setNotice("Working locally…");
    try {
      const result=await invoke(command,args);
      if(result!=null){save(result);setNotice(label);}
      else setNotice("No file selected.");
    }catch(e){setNotice(String(e));}
    finally{setBusy(false);}
  }
  const current=jobs?.active,last=jobs?.last_receipt;
  return <section className="tt-panel native-planning" aria-label="Native model registry">
    <header className="tt-panel-head"><small>FIRST OFFICE R1.3 / LOCAL EVIDENCE</small><h3>Native Model Registry</h3></header>
    <p>Stored fingerprints are not permission to run. GGUF selection records local file identity and declared metadata without loading the model or exposing its path.</p>
    <div className="tt-actions">
      <button type="button" disabled={busy} onClick={()=>action("native_registry",{refresh:true},setRegistry,"Ollama observation finished. See the source status below.")}>Refresh Ollama inventory</button>
      <button type="button" disabled={busy} onClick={()=>action("native_pick_gguf",{},setRegistry,"Selected GGUF fingerprint saved as inventory only.")}>Select local GGUF</button>
      <button type="button" disabled={busy} onClick={()=>action("native_job_status",{},setJobs,"Native job state checked.")}>Check native worker status</button>
      <button type="button" disabled={busy} onClick={()=>{setServe(null);action("native_phiserve_status",{},setServe,"PhiServe status received. Model identity and execution remain unverified.");}}>Observe local PhiServe</button>
      <button type="button" disabled={busy} onClick={()=>{setStream(null);action("native_pick_phistream",{},setStream,"Imported reported historical PhiStream counters. This does not qualify GPU admission.");}}>Inspect saved PhiStream snapshot</button>
      <button type="button" disabled={busy} onClick={()=>{setTelemetry(null);action("native_telemetry",{},setTelemetry,"Hardware and telemetry evidence checked.");}}>Observe PhiVital and GPU policy</button>
    </div>
    <p role="status" className="tt-reality">{notice}</p>
    {registry&&<><p className="tt-quiet">Saved generation {registry.generation} · {safeLabel(registry.storage_status)} · Ollama: {safeLabel(registry.ollama_status)} · Foundry: {safeLabel(registry.foundry_status)}</p>
    <div aria-label="Model inventory">{registry.models.map(model=><details key={model.id}>
      <summary>{model.name} · {safeLabel(model.availability)}</summary>
      <dl>{[
        ["Revision",model.revision],["SHA-256",model.sha256],["Architecture",model.architecture],
        ["Parameters",model.parameter_count?.toLocaleString()??model.parameter_size],["Backend",model.backend],
        ["Quantization / format", [model.quantization,model.format].filter(Boolean).join(" / ")],
        ["License",model.license],["Provenance",model.provenance],["Capabilities",model.capabilities.join(", ")],
        ["Hardware requirements",model.hardware_requirements],["Validation",safeLabel(model.validation_status)],
      ].map(([key,value])=><React.Fragment key={key}><dt>{key}</dt><dd>{value||"Not established"}</dd></React.Fragment>)}</dl>
    </details>)}</div></>}
    {jobs&&<article><h4>Native worker</h4>
      <p>{current?`${safeLabel(current.lane)} job active${current.cancel_requested?", cancellation requested":""}`:"No active Office job observed."}</p>
      {current&&!current.cancel_requested&&<button type="button" disabled={busy} onClick={()=>action("native_job_cancel",{jobId:current.job_id},setJobs,"Cancellation requested. Worker stop is not assumed.")}>Request cancellation</button>}
      {last&&<details><summary>Last job: {safeLabel(last.outcome)} · {safeLabel(last.worker_effect)}</summary><pre className="native-planning-result">{pretty(last)}</pre></details>}
    </article>}
    {serve&&<details><summary>PhiServe: reported registration and residency, not verified execution</summary><pre className="native-planning-result">{pretty(serve)}</pre></details>}
    {stream&&<details><summary>PhiStream: imported historical evidence, not current counters</summary><pre className="native-planning-result">{pretty(stream)}</pre></details>}
    {telemetry&&<details open><summary>PhiVital provider evidence and GPU admission</summary><pre className="native-planning-result">{pretty(telemetry)}</pre></details>}
  </section>;
}
