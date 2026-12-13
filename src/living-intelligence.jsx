import React,{useEffect,useRef,useState} from "react";
import {invoke} from "@tauri-apps/api/core";
import {accepted,assign,budgets,candidates,ledger,voiceKey} from "./voice-ledger.mjs";
import {voices} from "./pub.mjs";

const topics=["Skipping record","Garden lights","Two clocks","Full bookshelf","Solar arcade"];
const gib=n=>Number.isFinite(n)?(n/2**30).toFixed(1)+" GiB":"unknown";
function load(){
  try{const raw=localStorage.getItem(voiceKey);return {raw,data:ledger(raw)};}
  catch{return {data:null};}
}
export function LivingIntelligence({index,profile,settings}){
  const [saved,save]=useState(load),[rows,models]=useState([]),[choice,pick]=useState("");
  const binding=saved.data?.slots[index];
  const [budget,limit]=useState(binding?.budget??128),[topic,select]=useState(0);
  const [hardware,observe]=useState(null),[stream,snapshot]=useState(null);
  const [busy,lock]=useState(false),[message,say]=useState("No runtime contacted."),[receipt,show]=useState(null);
  const current=useRef(null),[job,setJob]=useState(null);
  const bound=rows.find(r=>r.name===binding?.model&&r.sha256===binding.digest);
  const selected=rows.find(r=>r.name===choice);
  useEffect(()=>()=>{if(current.current)invoke("native_job_cancel",{jobId:current.current}).catch(()=>{});},[]);
  const action=fn=>async e=>{
    if(!e.nativeEvent.isTrusted||busy)return;
    lock(true);say("Checking locally…");show(null);
    try{await fn();}catch(err){say(String(err));}finally{lock(false);}
  };
  async function refresh(){
    models([]);pick("");
    const registry=await invoke("native_registry",{refresh:true});
    const fresh=candidates(registry,await invoke("native_local_models"));
    models(fresh);say(fresh.length?fresh.length+" matching models. Completion support checked at generation.":"No eligible local models. Check Ollama.");
  }
  function record(next){
    if(!saved.data||localStorage.getItem(voiceKey)!==saved.raw)throw Error("Assignments changed. Reopen the pub.");
    const data=assign(saved.data,index,next,Date.now()),raw=JSON.stringify(data);
    localStorage.setItem(voiceKey,raw);save({raw,data});say(next?"Assignment recorded locally.":"Assignment cleared.");
  }
  async function discover(){
    observe(null);
    const [host,status,residents]=await Promise.allSettled(["native_social_capacity","native_job_status","native_residents"].map(cmd=>invoke(cmd)));
    observe({host:host.value,status:status.value,residents:residents.value});say("One-time snapshot. Unknown readings grant no admission.");
  }
  async function generate(){
    if(!bound||!binding||localStorage.getItem(voiceKey)!==saved.raw)throw Error("Refresh and verify the assignment first.");
    const turn={desk:index+1,voice:settings.voices[index],humor:settings.humor,topic,budget:binding.budget,model:binding.model,digest:binding.digest};
    const jobId=crypto.randomUUID();
    current.current=jobId;setJob(jobId);say("Requesting one local line…");
    try{
      const out=await invoke("native_social_turn",{jobId,turn});
      if(!accepted(out,jobId,turn))throw Error(out?.error||"No verified normal stop. No text accepted.");
      show({...out.result,jobId,topic,voice:turn.voice});say("One local response · no task or social history changes.");
    }finally{current.current=null;setJob(null);}
  }
  return <section className="local-voice" aria-label="Living Intelligence">
    <small>LOCAL OLLAMA / WORKING OFFICE</small>
    <h4>Living Intelligence · {profile.name}</h4>
    <p>Assign one model to desk {index+1}. Switching workers keeps their identities and cancels an active turn. No automatic generation.</p>
    {!saved.data&&<p role="alert">Assignment data invalid or unavailable. Preserved without changes.</p>}
    <fieldset disabled={busy}>
      <button onClick={action(refresh)}>Refresh local candidates</button>
      <label>Ollama model <select value={choice} onChange={e=>pick(e.target.value)}>
        <option value="">Choose a model</option>
        {rows.map(m=><option key={m.name} value={m.name}>{m.name} · {gib(m.size_bytes)}</option>)}
      </select></label>
      {selected&&<p>{selected.architecture} · {selected.quantization} · {selected.sha256}</p>}
      <label>Token cap <select value={budget} onChange={e=>limit(+e.target.value)}>{budgets.map(b=><option key={b}>{b}</option>)}</select></label>
      <button disabled={!selected||!saved.data} onClick={action(()=>record({model:selected.name,digest:selected.sha256,budget}))}>Save desk model</button>
      {binding&&<button onClick={action(()=>record(null))}>Unassign model</button>}
    </fieldset>
    <p>{binding?binding.model+" · "+binding.budget+" tokens · "+binding.digest+(bound?" · Inventory matched":" · Refresh required or identity changed"):"No model assigned"}</p>
    <fieldset disabled={busy}>
      <label>Fictional topic <select value={topic} onChange={e=>select(+e.target.value)}>{topics.map((v,i)=><option key={v} value={i}>{v}</option>)}</select></label>
      <p>One standalone line using the selected topic, {voices[settings.voices[index]]} voice and humor level. No names or history sent. 4,096 context · 90 s stream · automatic device · one shared slot, no queue.</p>
      <button disabled={!bound||!settings.frequency} onClick={action(generate)}>Generate one local line</button>
      {!settings.frequency&&<p>Dialogue is silent.</p>}
      <button onClick={action(discover)}>Check hardware and residency</button>
      <button onClick={action(async()=>{
        snapshot(null);const s=await invoke("native_pick_phistream");
        if(s?.source_schema==="PHISTREAM_HARDWARE_SNAPSHOT_V1"&&s.can_admit_gpu===false)snapshot(s);
        say(s?"PhiStream evidence only. No inference or GPU admission.":"Selection canceled.");
      })}>Inspect PhiStream snapshot</button>
    </fieldset>
    {job&&<button onClick={async e=>{
      if(!e.nativeEvent.isTrusted)return;
      try{await invoke("native_job_cancel",{jobId:job});say("Stop requested. Provider termination unconfirmed.");}catch{say("Check native worker status for cancellation.");}
    }}>Cancel local line</button>}
    <p role="status">{message}</p>
    {receipt&&<article><strong>Generated fiction · untrusted · {topics[receipt.topic]} / {voices[receipt.voice]}</strong>
      <p>{receipt.text}</p><small>{receipt.model} · {receipt.tokens} tokens · {receipt.digest} · job {receipt.jobId}</small></article>}
    {hardware&&<p>{hardware.host?.logical??"Unknown"} logical CPUs · RAM {gib(hardware.host?.available)} free of {gib(hardware.host?.total)} ·
      Slot {hardware.status?(hardware.status.active?"busy":"idle"):"unknown"} · Resident VRAM {gib(hardware.residents?.reduce((n,r)=>n+r.size_vram,0))}.
      Free VRAM, drivers, iGPU, NPU and thermals unverified. Requires model size plus 4 GiB free RAM.</p>}
    {stream&&<p>PhiStream · {stream.reported_observed_utc} · reported free RAM {gib(stream.reported_available_ram_bytes)} · free CUDA memory {gib(stream.reported_free_cuda_bytes)} · {stream.source_file_sha256}</p>}
    <details><summary>Assignment ledger · latest 96 changes</summary>
      {saved.data?.events.map(({at,desk,binding:b},i)=><p key={i}>{new Date(at).toLocaleString()} · desk {desk} · {b?b.model+" / "+b.digest+" / "+b.budget:"Unassigned"}</p>)}
    </details>
  </section>;
}
