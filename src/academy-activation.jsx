import React,{useEffect,useRef,useState} from "react";
import {invoke} from "@tauri-apps/api/core";
import {FORMATION_LIMIT} from "./academy-formation.mjs";
import {transcriptKey} from "./academy-transcript.mjs";
import {AcademyEvolution} from "./academy-evolution.jsx";
import {reviewActivation} from "./academy-activation.mjs";

const statusText={
  candidate_pins_unconfirmed:"No recommendation: formation or model pins could not be confirmed.",
  no_preference_equal_gate:"No preference: both candidates have exact retained baseline results.",
  one_candidate_for_manual_review:"One candidate has matching baseline evidence for manual review.",
  insufficient_baseline_evidence:"No recommendation: neither candidate has sufficient active baseline evidence."
};
export function AcademyActivation({desk,worker,plan}){
  const [inputs,setInputs]=useState(()=>[{},{}]),[set,pick]=useState(1),[view,show]=useState(null);
  const [busy,lock]=useState(false),[notice,say]=useState("");
  const active=useRef(false),pending=useRef(false),scope=useRef(null);
  useEffect(()=>{active.current=true;return()=>{active.current=false;};},[]);
  // Render state is not used as authorization. Prevent stale results on a changed desk or plan.
  const signature=JSON.stringify([desk,worker.name,worker.role,plan,set]);
  scope.current=signature;
  const run=fn=>async e=>{
    if(!e.nativeEvent.isTrusted||pending.current)return;
    pending.current=true;lock(true);say("");
    try{await fn();}catch(err){if(active.current){show(null);say(String(err));}}
    finally{pending.current=false;if(active.current)lock(false);}
  };
  const edit=(i,patch)=>{setInputs(list=>list.map((x,j)=>j===i?{...x,...patch}:x));show(null);say("");};
  async function observe(files,binding,withSources=false){
    const k=transcriptKey(desk),transcriptRaw=localStorage.getItem(k);
    const inventory=await invoke("native_local_models");
    const raw=await reviewActivation({files,desk,worker:{name:worker.name,role:worker.role},
      config:plan,set,transcriptRaw,inventory});
    if(scope.current!==binding||localStorage.getItem(k)!==transcriptRaw)
      throw Error("Desk, objective or transcript changed. Review again.");
    return withSources?{files,transcriptRaw,reviewRaw:raw,reviewPin:JSON.parse(raw).sha256,workerName:worker.name}:raw;
  }
  async function review(){
    show(null);
    if(inputs.some(x=>!x.file||x.file.size>FORMATION_LIMIT||!/^[a-f0-9]{64}$/i.test(x.pin?.trim()??"")))
      throw Error("Choose two formation files up to 16 KiB and supply both SHA-256 pins.");
    const files=await Promise.all(inputs.map(async x=>({
      raw:new TextDecoder("utf-8",{fatal:true,ignoreBOM:true}).decode(await x.file.arrayBuffer()),
      pin:x.pin.trim().toLowerCase()
    })));
    const raw=await observe(files,signature);
    if(active.current)show({raw,record:JSON.parse(raw),files,signature});
  }
  async function download(){
    if(view.signature!==signature||await observe(view.files,view.signature)!==view.raw)
      throw Error("Model inventory or evidence changed. Review again.");
    if(!active.current)return;
    const url=URL.createObjectURL(new Blob([view.raw],{type:"application/json"}));
    const a=document.createElement("a");a.href=url;a.download="desk-"+desk+".activation-review.json";a.click();
    setTimeout(()=>URL.revokeObjectURL(url),1000);say("Private review download requested.");
  }
  const current=view?.signature===signature?view:null;
  async function evolutionSources(){
    const sources=await observe(current.files,current.signature,true);
    if(!active.current||sources.reviewRaw!==current.raw)throw Error("Model inventory or evidence changed. Review activation again.");
    return {...sources,current:()=>active.current&&scope.current===current.signature&&
      localStorage.getItem(transcriptKey(desk))===sources.transcriptRaw};
  }
  return <details>
    <summary>Adaptive activation · evidence review only</summary>
    <p>Compare two pinned formations for one Academy exercise. This checks exact retained baseline answers for their model tags and digests, not whether the genome modules improve the model. It never loads, replaces or runs a model.</p>
    <fieldset disabled={busy}>
      {inputs.map((x,i)=><div key={i}>
        <label>Candidate {i+1} formation<input type="file" accept=".phigenome,.json"
          onChange={e=>edit(i,{file:e.target.files?.[0]??null})}/></label>
        <label>Candidate {i+1} SHA-256<input value={x.pin??""} maxLength={64} onChange={e=>edit(i,{pin:e.target.value})}/></label>
      </div>)}
      <label>Activation exercise set<select value={set} onChange={e=>{pick(Number(e.target.value));show(null);say("");}}>
        {Array.from({length:9},(_,i)=><option key={i}>{i+1}</option>)}
      </select></label>
      <button onClick={run(review)}>Review activation evidence</button>
      {current&&<section className="academy-results">
        <h4>{statusText[current.record.body.decision]}</h4>
        {current.record.body.candidates.map(c=><details key={c.formationSha256}>
          <summary>{c.model.name} · {c.model.digest.slice(0,12)}{c.formationSha256===current.record.body.recommendation?" · Review candidate":""}</summary>
          <p>{c.modelStatus} · {c.anchorStatus} · {c.result}</p>
          <code>{c.model.digest}</code><code>{c.formationSha256}</code>
          {c.evidence.map(e=><p key={e.sha256}>{e.arm} · {e.result}{e.withdrawn?" · Withdrawn":""}<code>{e.sha256}</code></p>)}
        </details>)}
        <p>Private review record SHA-256 <code>{current.record.sha256}</code></p>
        <button onClick={run(download)}>Download private activation review</button>
      </section>}
    </fieldset>
    {current&&<AcademyEvolution key={current.record.sha256} activation={current.record} checkSources={evolutionSources}/>}
    <p role="status">{notice}</p>
  </details>;
}
