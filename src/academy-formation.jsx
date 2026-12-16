import React,{useEffect,useRef,useState} from "react";
import {invoke} from "@tauri-apps/api/core";
import {identity} from "./first-breath.mjs";
import {readTranscript} from "./academy-transcript.mjs";
import {genomeModules,FORMATION_LIMIT,compareFormation,exportFormation,inspectFormation} from "./academy-formation.mjs";

const lastHash=s=>s.data.events.at(-1)?.sha256??null;
export function AcademyFormation({desk,worker,plan}){
  const [models,setModels]=useState(null),[model,setModel]=useState(""),[ids,setIds]=useState([]);
  const [include,setInclude]=useState(false),[verdict,setVerdict]=useState(""),[preview,setPreview]=useState(null);
  const [file,setFile]=useState(null),[pin,setPin]=useState(""),[review,setReview]=useState(null);
  const [busy,setBusy]=useState(false),[notice,say]=useState("");
  const active=useRef(false),pending=useRef(false),scope=useRef(null);
  scope.current={plan,worker};
  useEffect(()=>{active.current=true;return()=>{active.current=false;};},[]);
  const action=fn=>async e=>{
    if(!e.nativeEvent.isTrusted||pending.current)return;
    pending.current=true;setBusy(true);say("");
    try{await fn();}catch(err){if(active.current)say(String(err));}
    finally{pending.current=false;if(active.current)setBusy(false);}
  };
  const inventory=async()=>{
    const rows=await invoke("native_local_models");
    if(!Array.isArray(rows))throw Error("Model inventory unavailable.");
    return rows.filter(m=>typeof m.name==="string"&&m.name&&typeof m.digest==="string"&&/^[0-9a-f]{64}$/.test(m.digest));
  };
  const key=m=>JSON.stringify([m.name,m.digest]);
  const reset=()=>{setPreview(null);say("");};
  async function refresh(){
    reset();setModels(null);setModel("");setReview(null);
    const rows=await inventory();
    if(active.current){setModels(rows);say(rows.length+" model manifests reported. No model loaded.");}
  }
  async function prepare(){
    setPreview(null);
    const binding=scope.current;
    const found=models?.find(m=>key(m)===model);
    if(!found)throw Error("Select an observed local model manifest.");
    const transcriptHead=include?lastHash(await readTranscript(localStorage,desk)):null;
    if(include&&!transcriptHead)throw Error("There is no retained transcript head.");
    const raw=await exportFormation({desk,profile:await identity(desk,worker),role:worker.role,
      model:{name:found.name,digest:found.digest},config:plan,moduleIds:ids,transcriptHead,
      transferVerdict:verdict.trim().toLowerCase()||null});
    if(active.current){setPreview({raw,packet:JSON.parse(raw),binding});say("Formation preview ready. No settings changed.");}
  }
  async function download(){
    const sameScope=()=>scope.current.plan===preview.binding.plan&&scope.current.worker===preview.binding.worker;
    if(!sameScope())throw Error("Desk or curriculum changed. Preview again.");
    const b=preview.packet.body;
    const rows=await inventory();
    if(!rows.some(m=>key(m)===key(b.model)))throw Error("Model manifest changed or is no longer listed. Refresh and preview again.");
    if(b.evidence.transcriptHead&&lastHash(await readTranscript(localStorage,desk))!==b.evidence.transcriptHead)
      throw Error("Transcript changed. Preview again.");
    if(!sameScope())throw Error("Desk or curriculum changed. Preview again.");
    if(!active.current)return;
    const url=URL.createObjectURL(new Blob([preview.raw],{type:"application/json"}));
    const a=document.createElement("a");a.href=url;a.download="desk-"+desk+".phigenome";a.click();
    setTimeout(()=>URL.revokeObjectURL(url),1000);
    say("Private formation download requested · "+preview.packet.sha256);
  }
  async function inspect(){
    setReview(null);
    if(!file||file.size>FORMATION_LIMIT)throw Error("Choose a formation file up to 16 KiB.");
    const raw=new TextDecoder("utf-8",{ignoreBOM:true,fatal:true}).decode(await file.arrayBuffer());
    const packet=await inspectFormation(raw,pin.trim().toLowerCase());
    const profile=await identity(desk,worker);
    const transcriptHead=packet.body.evidence.transcriptHead&&packet.body.desk===desk&&packet.body.profile===profile
      ?lastHash(await readTranscript(localStorage,desk)):null;
    if(active.current){
      // Offline inspection does not query a provider or reuse a potentially stale observation.
      setReview({packet,comparison:compareFormation(packet,{desk,profile,role:worker.role,models:null,transcriptHead})});
      say("Canonical formation verified. Nothing applied.");
    }
  }
  async function checkModel(){
    const rows=await inventory();
    if(active.current)setReview({...review,comparison:{...review.comparison,
      model:compareFormation(review.packet,{models:rows}).model}});
  }
  return <details className="academy-results">
    <summary>ΦGenome · private formation manifest</summary>
    <p>Describe this desk, a model pin and optional behavioral modules. This does not load a model, attach memory, apply modules or grant authority.</p>
    <fieldset disabled={busy}>
      <button onClick={action(refresh)}>Read formation model inventory</button>
      <label>Formation model<select value={model} onChange={e=>{setModel(e.target.value);reset();}}>
        <option value="">Choose an advertised manifest</option>
        {models?.map(m=><option key={key(m)} value={key(m)}>{m.name} · {m.digest.slice(0,12)}</option>)}
      </select></label>
      <p>Choose modules in order. Clear the list to start over.</p>
      {genomeModules().map(m=><label key={m.id}>
        <input type="checkbox" checked={ids.includes(m.id)} onChange={e=>{setIds(e.target.checked?[...ids,m.id]:ids.filter(x=>x!==m.id));reset();}}/>
        {m.label} · {m.text}
      </label>)}
      <button type="button" onClick={()=>{setIds([]);reset();}}>Clear formation modules</button>
      <label><input type="checkbox" checked={include} onChange={e=>{setInclude(e.target.checked);reset();}}/>Reference current private transcript head</label>
      <label>Transfer verdict digest (optional reference only)<input value={verdict} maxLength={64} onChange={e=>{setVerdict(e.target.value);reset();}}/></label>
      <button disabled={!model} onClick={action(prepare)}>Preview formation</button>
      {preview&&<section>
        <p>{preview.packet.body.model.name} · <code>{preview.packet.body.model.digest}</code></p>
        <p>Order: {preview.packet.body.genome.modules.map(m=>m.id).join(" → ")||"none"}</p>
        <p>Uses the currently shown curriculum draft. File contains fingerprints and the model name, not private evidence bodies.</p>
        <code>{preview.packet.sha256}</code>
        <button onClick={action(download)}>Download private formation</button>
      </section>}
      <hr/>
      <label>Choose a formation file<input type="file" accept=".phigenome,.json" onChange={e=>{setFile(e.target.files?.[0]??null);setReview(null);say("");}}/></label>
      <label>Expected formation digest<input value={pin} maxLength={64} onChange={e=>{setPin(e.target.value);setReview(null);say("");}}/></label>
      <button disabled={!file||pin.length!==64} onClick={action(inspect)}>Inspect formation offline</button>
      {review&&<section>
        <p>{review.packet.body.model.name} · <code>{review.packet.body.model.digest}</code></p>
        <p>Desk {review.packet.body.desk} · {review.packet.body.role} · <code>{review.packet.body.profile}</code></p>
        <p>Curriculum SkillPack: <code>{review.packet.body.curriculum.skillPackSha256}</code></p>
        {review.packet.body.evidence.transcriptHead&&<p>Transcript reference: <code>{review.packet.body.evidence.transcriptHead}</code></p>}
        {review.packet.body.evidence.transferVerdict&&<p>Transfer reference: <code>{review.packet.body.evidence.transferVerdict}</code></p>}
        <p>Genome {review.packet.body.genome.revision} · {review.packet.body.genome.modules.map(x=>x.id).join(" → ")||"no modules"}</p>
        <p>Model: {review.comparison.model} · Desk profile: {review.comparison.profile}</p>
        <p>Transcript head: {review.comparison.transcript} · Transfer verdict: {review.comparison.transfer}</p>
        <button onClick={action(checkModel)}>Compare advertised model pin</button>
      </section>}
    </fieldset>
    <p role="status">{notice}</p>
  </details>;
}
