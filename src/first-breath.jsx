import {RightFit} from "./right-fit.jsx";
import {BlindReview} from "./aptitude.jsx";
import React,{useEffect,useRef,useState} from "react";
import {invoke} from "@tauri-apps/api/core";
import {dashboard,identity,prepareTest,prompt,reviewPreview} from "./first-breath.mjs";
import {useOfficeJob} from "./office-jobs.jsx";
import {jobs} from "./mission.mjs";
import "./first-breath.css";

const gib=n=>(n/2**30).toFixed(2);
export function FirstBreath({profiles,readProfile,close,aptitude=false}){
  const [blind,compare]=useState(false);
  const [models,list]=useState([]),[choice,pick]=useState(""),[index,select]=useState(0);
  const [rows,show]=useState(null),[plan,stage]=useState(null),[busy,lock]=useState(false);
  const [message,say]=useState("No model contact yet."),[consent,allow]=useState(false);
  const status=useRef(null),review=useRef(null);
  useEffect(()=>{
    if(plan)review.current?.focus();
  },[plan]);
  const job=useOfficeJob(),cancel=useRef(job.cancel),active=useRef(false),stop=useRef(false);
  cancel.current=job.cancel;
  useEffect(()=>{stop.current=false;return ()=>{stop.current=true;cancel.current().catch(()=>{});};},[]);
  const model=models[choice],desk=index+1,worker=profiles[index];
  function reset(){stage(null);allow(false);}
  const click=action=>async e=>{
    if(!e.nativeEvent.isTrusted||active.current)return;
    active.current=true;stop.current=false;lock(true);say("Checking local records…");
    try{await action();}
    catch(err){
      reset();
      say(String(err)+(action===run?" No automatic retry. Check Dream Desk history.":" No test started."));
      status.current?.focus();
    }
    finally{lock(false);active.current=false;}
  };
  async function connect(){
    reset();show(null);list([]);pick("");
    const inventory=await invoke("native_local_models");
    list(inventory);say(inventory.length?"Local Ollama listed "+inventory.length+" candidates. Choose a model to check it.":
      "Ollama responded but listed no eligible local models. Check the installed text models and retry.");
  }
  async function refresh(){
    show(null);
    const history=await invoke("dream_sessions");
    const result=await dashboard(profiles,model,history,jobId=>invoke("dream_recover",{jobId}),aptitude);
    show(result);return {history,result};
  }
  async function preview(){
    reset();
    const test=await prepareTest(desk,worker,model,aptitude);
    const {history}=await refresh();
    if(history.length>=64)throw Error("Dream Desk history full.");
    if(stop.current)return;
    say("Checking the local job slot, memory and Ollama model capabilities…");
    const reply=await invoke("native_preview_first_breath",{test});
    if(stop.current)return;
    stage(reviewPreview(test,reply));
    say("Review one local test. No inference has started.");
  }
  async function run(){
    if(!plan||!consent)return;
    const {test}=plan;
    reset();show(null);
    if(await identity(desk,readProfile(desk))!==test.profile||stop.current)throw Error("Profile changed or test stopped.");
    say("One local request in progress. Keep this window open.");
    const result=await job.run("native_first_breath",{test});
    const checked=(await refresh()).result[index];
    if(stop.current||checked.session!==test.session||checked.job!==result.job_receipt.job_id)
      throw Error("No matching completed test confirmed.");
    say("Desk "+desk+" · "+checked.status+". Review the retained receipt.");
    status.current?.focus();
  }
  if(blind==="fit")return <RightFit readProfile={readProfile} models={models} model={model} close={()=>compare(false)}/>;
  if(blind)return <BlindReview desk={desk} readProfile={readProfile} models={models} model={model} close={()=>compare(false)}/>;
  return <section className="mission breath" aria-label={aptitude?"Aptitude":"First Breath"}>
    <small>LOCAL QUALIFICATION　 /　 ONE DESK PER APPROVAL</small>
    <h2>Operation {aptitude?"Aptitude":"First Breath"}</h2>
    {aptitude?<p>One specialty exercise per desk. Run each model separately with explicit approval. Blind scoring reads saved replies only. Two models across all desks consume 24 shared history slots.</p>:<p>Each desk gets one short calculation and a unique marker. An exact reply checks that example only. It cannot establish general competence or prove isolation.</p>}
    <button disabled={busy} onClick={close}>Return to mission prep</button>{" "}
    <button disabled={busy} onClick={click(connect)}>Check local Ollama</button>{" "}
    <select disabled={busy} aria-label="Test model" value={choice} onChange={e=>{reset();show(null);pick(e.target.value);say("Check history or preview a test.");}}>
      <option value="">Choose installed model</option>
      {models.map((m,i)=><option key={i} value={i}>{m.name}</option>)}
    </select>{" "}
    <button disabled={busy||!model} onClick={click(async()=>{reset();await refresh();say("Latest local records checked. No model call.");})}>Check test history</button>
    <p ref={status} tabIndex={-1} role="status">{message}</p>
    {rows&&<p>{rows.filter(r=>r.status===(aptitude?"Response recorded":"Exact response")).length} / 12 {aptitude?"recorded":"exact"} · latest attempt per desk for this model name · no mission authority</p>}
    <div className="breath-grid">{profiles.map((p,i)=><button key={i} disabled={busy} aria-pressed={index===i}
      onClick={()=>{select(i);reset();say("Desk "+(i+1)+" selected.");}}>
      <strong>{i+1} · {p.name}</strong><span>{jobs[i][0]}</span><small>{rows?.[i].status??"Unchecked"}</small></button>)}</div>
    <h3>Desk {desk} · {worker.name} · {worker.role}</h3>
    {aptitude&&model&&!plan&&<button disabled={busy} onClick={()=>compare(true)}>Compare saved answers</button>}
    {aptitude&&model&&!plan&&<button disabled={busy} onClick={()=>compare("fit")}>Open Right Fit</button>}
    {!aptitude&&rows?.[index]?.finish&&<div className="shift-budget">
      <p>{new Date(rows[index].at).toLocaleString()} · {rows[index].stats}</p>
      <p>Fresh request · no prior turns · job {rows[index].job}</p>
      <code>Finish SHA-256 {rows[index].finish}</code></div>}
    {!plan&&<button disabled={busy||!model} onClick={click(preview)}>Preview desk test</button>}
    {plan&&<div className="shift-budget breath-review" ref={review} tabIndex={-1} role="region" aria-label="Local test preview">
      <strong>{model.name} · one live Ollama request</strong><code>{model.digest}</code>
      <div className="breath-checks">
        <div>Local model<b>Text completion</b></div>
        <div>Job slot<b>Idle at preview</b></div>
        <div>History<b>{plan.slots} of 64 free</b></div>
      </div>
      <p>Available RAM {gib(plan.sample.available)} GiB · estimated minimum {gib(plan.sample.required)} GiB · NVIDIA free {plan.sample.gpu?gib(plan.sample.gpu[0])+" GiB":"unknown"} · VRAM observation only</p>
      <pre>{prompt(plan.test)}</pre>
      <p>Saved role · no prior turns · automatic device · 8,192 context · up to 2,048 output tokens · 300 seconds. Request and reply stay in Dream Desk. {plan.slots} of 64 history slots free. No inbox assignment.</p>
      <label><input type="checkbox" checked={consent} disabled={busy} onChange={e=>allow(e.target.checked)}/> I approve this single local inference and history write.</label>
      <button className="gold" disabled={busy||!consent} onClick={click(run)}>Run one live test</button>
      <button disabled={busy} onClick={reset}>Discard preview</button>
    </div>}
    {job.id&&<button onClick={()=>{stop.current=true;cancel.current().then(ok=>say(ok?"Cancellation requested.":"Stop unconfirmed.")).catch(()=>say("Stop unconfirmed."));}}>Stop test</button>}
    {!aptitude&&rows&&<details><summary>Private desk report</summary><textarea aria-label="Desk test report" readOnly rows={9} value={JSON.stringify({authority:"none",model:model.name,digest:model.digest,rows},null,2)}/></details>}
  </section>;
}
