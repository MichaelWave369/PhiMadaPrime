import React,{useEffect,useRef,useState} from "react";
import {invoke} from "@tauri-apps/api/core";
import {useOfficeJob} from "./office-jobs.jsx";
import {DeskPortrait} from "./valley-desk.jsx";
import {archive,checkPair,checkCatalog,proposal} from "./research.mjs";
import "./research.css";

function download(data){
  const url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:"application/json"}));
  const a=document.createElement("a");a.href=url;a.download="PhiFoundry-"+Date.now()+".json";a.click();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
}
function Bars({labels,values,unit}){
  const max=Math.max(...values)||1;
  return labels.map((label,i)=><div className="research-bar" key={label}>
    <span>{label}</span><meter min="0" max={max} value={values[i]} aria-label={label}/>
    <strong>{values[i]} {unit}</strong></div>);
}
function Raw({title,data}){
  return <details><summary>{title}</summary><pre>{JSON.stringify(data,null,2)}</pre></details>;
}

export function Research({profiles,onReview}){
  const [desk,select]=useState(1),[specialist,pick]=useState("scientist"),[catalog,load]=useState(null);
  const [past,inspect]=useState(null),[draft,stage]=useState(null),[result,show]=useState(null);
  const [checked,agree]=useState(false),[busy,setBusy]=useState(""),[notice,say]=useState("Ready for local review.");
  const job=useOfficeJob(),cancel=useRef(job.cancel);
  cancel.current=job.cancel;
  useEffect(()=>()=>{cancel.current().catch(()=>{});},[]);
  const model=catalog?.models.find(m=>m.id===specialist);
  const action=fn=>async e=>{
    if(!e.nativeEvent.isTrusted||busy)return;
    try{await fn();}catch(err){say(String(err));}finally{setBusy("");}
  };
  function clear(){stage(null);agree(false);show(null);say("Ready for local review.");}
  async function inventory(){
    clear();load(null);setBusy("Checking bundled checkpoints");
    const data=checkCatalog(await job.run("native_foundry",{request:JSON.stringify({operation:"catalog"})}));
    load(data);say("Nine checkpoint identities checked. No trial started.");
  }
  function prepare(training){
    clear();stage(proposal(desk,model,catalog,training));say("Proposal prepared. No execution authorized.");
  }
  async function benchmark(){
    if(!checked||!draft?.plan)return;
    agree(false);show(null);setBusy("Awaiting Windows approval or trial receipt");
    const receipt=checkPair(await job.run("native_research_pair",{plan:draft.plan}),draft.plan);
    show(receipt);say(receipt.matched?"Two artifacts matched.":"Two artifacts differed. Inspect both hashes.");
  }
  async function history(){
    inspect(null);setBusy("Reading the pinned holdout report");
    inspect(archive(await invoke("native_cognitive_snapshot")));say("Archived report checked. No new evaluation.");
  }
  return <section className="research" aria-label="ΦFoundry laboratory">
    <header><small>Φ WORLD / RESEARCH LABORATORY</small><h2>ΦFoundry</h2>
      <p>Local CPU experiments · no project access, deployment or automatic training</p>
    </header>
    <div className="research-status" role="status">
      <div data-still="true"><DeskPortrait index={desk-1}/></div>
      <span><strong>Desk {desk} · {profiles[desk-1].name}</strong><br/>{busy||notice}</span>
      {job.id&&<button disabled={job.cancelRequested} onClick={async()=>{
        try{if(await job.cancel())setBusy("Stop requested · waiting for the worker to exit");
          else setBusy("No active job observed. Decline any open Windows prompt.");}
        catch{setBusy("Stop unconfirmed. Choose No if Windows is asking for approval.");}
      }}>Request stop</button>}
    </div>
    <div className="research-grid">
      <article>
        <h3>Experiment proposal</h3>
        <fieldset disabled={!!busy}>
          <label>Research desk <select value={desk} onChange={e=>{clear();select(+e.target.value);}}>
            {profiles.map((p,i)=><option key={i} value={i+1}>{i+1} · {p.name}</option>)}</select></label>
          <p>Desk credit is a label. This uses the bundled specialist independently of the resident’s Ollama assignment.</p>
          <button onClick={action(inventory)}>Check nine specialists</button>
          {model&&<>
            <label>Checkpoint <select value={specialist} onChange={e=>{clear();pick(e.target.value);}}>
              {catalog.models.map(m=><option key={m.id}>{m.id}</option>)}</select></label>
            <Raw title="Checkpoint manifest" data={model.manifest}/>
            <button onClick={action(()=>prepare(false))}>Propose repeatability test</button>
          </>}
          <button onClick={action(()=>prepare(true))}>Propose sampling training</button>
          {draft&&<div className="research-review">
            <strong>{draft.hypothesis}</strong>
            <Raw title="Review exact proposal" data={draft}/>
            <button onClick={action(()=>download(draft))}>Export proposal</button>
            {draft.plan?<><p>{draft.plan.specialist} · one catalog recheck and two CPU trials · 45 seconds maximum per worker call</p>
              <code>{draft.plan.checkpoint}</code>
              <label><input type="checkbox" checked={checked} onChange={e=>agree(e.target.checked)}/> I reviewed this pair and the bundled input</label>
              <button disabled={!checked} onClick={action(benchmark)}>Confirm pair in Windows</button>
            </>:<p>96 synthetic training rows · 24 held out · 80 CPU passes. Register and train separately in Cognitive Foundry.</p>}
          </div>}
        </fieldset>
      </article>
      <article>
        <h3>Current trial evidence</h3>
        {result?<><strong>{result.matched?"Matching artifacts":"Artifact mismatch"}</strong>
          <Bars labels={["Trial 1","Trial 2"]} values={result.trials.map(t=>t.elapsed_us/1000)} unit="ms"/>
          <p>Worker wall time includes launch and validation. Equal hashes measure repeatability on one input. Quality remains unmeasured.</p>
          {result.trials.map((t,i)=><p key={i}>Artifact {i+1} · <code>{t.artifact_sha256}</code></p>)}
          <Raw title="Metrics, pins and native receipt" data={result}/>
          <button onClick={action(()=>download({proposal:draft,receipt:result}))}>Export trial evidence</button>
        </>:<p>No accepted pair in view. Export evidence before changing proposals or leaving.</p>}
        <h3>Archived PhiScientist holdout</h3>
        <button disabled={!!busy} onClick={action(history)}>Inspect archived comparison</button>
        {past&&<>
          <p>{past.dataset.trainCount} training · {past.dataset.holdoutCount} held out · {past.dataset.overlap} exact overlaps</p>
          <p>Sampling policy MAE · lower is better</p>
          <Bars labels={["Candidate","Inherited","Ridge"]} values={past.scores} unit=""/>
          <p>Historical synthetic evaluation. Independent of the pair above and the 96-row training proposal.</p>
          <Raw title="Rights, provenance and fingerprints" data={past.dataset}/>
          <Raw title="Pinned experiment and report" data={past.experiment}/>
        </>}
        <button disabled={!!busy} onClick={action(onReview)}>Open Cognitive Foundry for review</button>
      </article>
    </div>
  </section>;
}
