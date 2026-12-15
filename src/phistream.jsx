import React,{useEffect,useRef,useState} from "react";
import {invoke} from "@tauri-apps/api/core";
import {nativeOffice} from "./native-planning.jsx";
import {InferenceObservatory} from "./inference-observatory.jsx";
import {TowerStudio} from "./tower-studio.jsx";
import {LAYERS,PASSES,STEPS,sizes,streamFrame,memory,inspectStream,readStream} from "./phistream.mjs";

const size=mb=>memory(mb*2**20);
const serial=i=>String(i).padStart(2,"0");
function Gauge({label,free,total}){
  return <div className="ps-gauge">
    <span>{label}</span>
    <strong>{free===null?"Unreported":memory(free)+" / "+memory(total)}</strong>
    {free!==null&&<meter aria-label={label} min="0" max={total} value={free}/>}
  </div>;
}
function Snapshot({slot,record,busy,load,clear}){
  const picker=useRef(null);
  return <article className="ps-record" aria-label={"Snapshot "+slot}>
    <header><h3>Snapshot {slot}</h3>
      <button type="button" disabled={busy} onClick={()=>nativeOffice?load(slot):picker.current.click()}>
        {record?"Replace":"Import"} {slot}</button>
      {!nativeOffice&&<input type="file" hidden ref={picker} accept=".json,application/json" aria-label={"Choose PhiStream snapshot "+slot}
        onChange={e=>{const file=e.currentTarget.files?.[0];e.currentTarget.value="";if(file)load(slot,file);}}/>}
      {record&&<button type="button" disabled={busy} onClick={clear}>Clear {slot}</button>}
    </header>
    {record?<><time>{record.when}</time>
      <Gauge label="RAM available" free={record.ram} total={record.total}/>
      <Gauge label="CUDA memory free" free={record.cuda} total={record.vram}/>
      <details><summary>Source SHA-256</summary><code>{record.hash}</code></details>
    </>:<p>Choose a saved PhiStream hardware snapshot to see its reported memory.</p>}
  </article>;
}
function difference(a,b){
  if(a===null||b===null)return "Unavailable";
  const d=b-a;
  return (d>0?"+":d<0?"−":"")+memory(Math.abs(d));
}
function Snapshots(){
  const [records,put]=useState({A:null,B:null}),[busy,lock]=useState(false),[notice,say]=useState("");
  const {A,B}=records;
  async function load(slot,file){
    if(busy)return;
    lock(true);say("Waiting for snapshot "+slot+"…");
    try{
      const result=nativeOffice?await invoke("native_pick_phistream"):await readStream(file);
      if(!result){say("Selection canceled. Previous readings kept.");return;}
      const record=nativeOffice?inspectStream(result):result;
      put(prev=>({...prev,[slot]:record}));
      say("Loaded "+slot+" for local comparison. These readings are historical.");
    }catch{
      say("Could not load "+slot+". Choose a supported V1 JSON snapshot up to 256 KiB. Previous readings kept.");
    }finally{lock(false);}
  }
  return <section className="ps-panel" aria-label="Saved hardware snapshots">
    <h2>Compare saved readings</h2>
    <p>Choose up to two PhiStream V1 JSON files, each up to 256 KiB. These are unverified historical readings. Leaving this tab clears the comparison.</p>
    <div className="ps-pair">
      {["A","B"].map(slot=><Snapshot key={slot} {...{slot,busy,load}} record={records[slot]}
        clear={()=>{put(prev=>({...prev,[slot]:null}));say("Cleared snapshot "+slot+".");}}/>)}
    </div>
    <div role="status">{notice}</div>
    {A&&B&&<div className="ps-delta">
      <strong>B minus A</strong>
      <span>Available RAM <b>{difference(A.ram,B.ram)}</b></span>
      <span>Free CUDA memory <b>{difference(A.cuda,B.cuda)}</b></span>
      {A.hash===B.hash?<span>Identical file bytes</span>:
        <span>{A.total!==B.total||A.vram!==B.vram?"Reported capacities differ. ":""}Device identity is unverified.</span>}
    </div>}
    <details><summary>How to get a snapshot</summary>
      <p>In a separate, configured PhiStream checkout, use its read-only snapshot command with a new output filename. Keep the JSON private. It can include machine details.</p>
      <pre>py -m phistream.cli hardware-snapshot --gpu none --output office-ram.json</pre>
      <p>For a CUDA snapshot on a configured machine use <code>--gpu cuda</code> and another filename. No automatic scan, model execution or GPU authorization occurs here.</p>
      <a href="https://github.com/MichaelWave369/PhiStream/blob/main/docs/HARDWARE_ADVISOR.md" target="_blank" rel="noreferrer">PhiStream hardware guide</a>
    </details>
  </section>;
}

export function PhiStream({light,onLight}){
  const [keep,pin]=useState(2),[mb,resize]=useState(256),[step,seek]=useState(0);
  const [playing,play]=useState(false),[paused,pause]=useState(false);
  const frame=streamFrame(step,keep,mb);
  const {pass,layer,held,reuse,action,peak,saved,transferred}=frame;
  const last=step===STEPS-1;
  useEffect(()=>{
    if(!playing||paused)return;
    if(last){play(false);return;}
    const timer=setTimeout(()=>seek(step+1),1400);
    return ()=>clearTimeout(timer);
  },[playing,paused,step,last]);
  useEffect(()=>{
    const stop=()=>{if(document.hidden)play(false);};
    document.addEventListener("visibilitychange",stop);
    return ()=>document.removeEventListener("visibilitychange",stop);
  },[]);
  function jump(next){play(false);seek(next);}
  return <div className="ps-room">
    <TowerStudio room="PhiStream" {...{light,onLight,frame,paused}} onPause={v=>{pause(v);if(v)play(false);}}/>
    <section className="ps-panel ps-lab" aria-label="Layer streaming demonstration">
      <header><h2>Layer by layer</h2><span className="ps-tag">Simulation · weights only</span>
        <div className="ps-actions">
          <button type="button" className="ps-play" onClick={()=>{
            if(last)seek(0);pause(false);play(!playing);
          }}>{playing?"Stop demo":last?"Replay demo":"Play demo"}</button>
          <button type="button" disabled={last} onClick={()=>jump(step+1)}>Step</button>
          <button type="button" onClick={()=>jump(0)}>Rewind</button>
        </div>
      </header>
      <div className="ps-controls">
        <label>Layer size<select value={mb} onChange={e=>{resize(Number(e.target.value));jump(0);}}>
          {sizes.map(n=><option key={n} value={n}>{size(n)}</option>)}</select></label>
        <label>Keep in VRAM<select value={keep} onChange={e=>{pin(Number(e.target.value));jump(0);}}>
          {Array.from({length:LAYERS+1},(_,i)=><option key={i} value={i}>{i===0?"None":i===LAYERS?"All 8 layers":"First "+i}</option>)}</select></label>
        <label>Pass<select value={pass} onChange={e=>jump((Number(e.target.value)-1)*LAYERS+layer-1)}>
          {Array.from({length:PASSES},(_,i)=><option key={i} value={i+1}>{i+1} of {PASSES}</option>)}</select></label>
        <div className="ps-readout"><span>Pass {pass} · Layer {serial(layer)}</span><strong>{action}</strong></div>
      </div>
      <div className="ps-strips" role="group" aria-label="Select layer">
        {Array.from({length:LAYERS},(_,i)=><button type="button" key={i}
          data-held={i<held} aria-pressed={i+1===layer} onClick={()=>jump((pass-1)*LAYERS+i)}>
          <b>{serial(i+1)}</b><small>{i<held?"Held":i<keep?"To keep":"Stream"}</small></button>)}
      </div>
      <p className="ps-note">{reuse?"This layer stayed in VRAM after the first pass. No transfer is needed.":
        frame.first?"This layer moves through RAM to VRAM once and stays there for later passes.":
        "This layer moves through RAM to VRAM on every pass. Its slot can be reused."}</p>
      <div className="ps-totals">
        <div><span>Peak weights in VRAM</span><strong>{size(peak)}</strong></div>
        <div><span>To GPU over four passes</span><strong>{size(transferred)}</strong></div>
        <div><span>Transfer saved vs. keeping none</span><strong>{size(saved)}</strong></div>
      </div>
      <details><summary>How the example works</summary>
        <p>Eight equal layers, four passes, one staging slot for any streamed layer. Each retained layer saves three transfers. The totals show all four passes, including the first load. Cache, activations, runtime overhead and transfer speed are excluded. No weights are read and the example cannot predict whether a model fits.</p>
      </details>
    </section>
    <Snapshots/>
    <details className="ps-panel ps-more"><summary>Inference Observatory · PhiServe R15 evidence</summary>
      <InferenceObservatory/>
    </details>
  </div>;
}
