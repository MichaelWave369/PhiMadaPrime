import {readRoster} from "./staffing.mjs";
import {matchRoster,checkRoster} from "./desk-readiness.mjs";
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
  const [saved,setSaved]=useState(null);
  const roster=import.meta.env.VITE_PUBLIC_PAGES?null:saved;
  const model=roster?roster.desks[index].model:models[choice],desk=index+1,worker=profiles[index];
  function verify(){
    if(!import.meta.env.VITE_PUBLIC_PAGES&&roster)checkRoster(localStorage,roster.snapshot);
  }
  async function checkAssignments(){
    reset();show(null);list([]);pick("");setSaved(null);
    const snapshot=readRoster(localStorage);
    const inventory=await invoke("native_staffing_inventory");
    const desks=matchRoster(snapshot,inventory);
    const history=await invoke("dream_sessions");
    const result=await dashboard(profiles,desks.map(d=>d.model),history,jobId=>invoke("dream_recover",{jobId}));
    checkRoster(localStorage,snapshot);
    const next=desks.findIndex((d,i)=>d.model&&result[i].status==="Untested");
    select(next<0?Math.max(0,desks.findIndex(d=>d.model)):next);
    setSaved({snapshot,desks});show(result);
    say(desks.filter(d=>d.model).length+" / 12 fingerprints confirmed · "+(64-history.length)+" history slots free at check. No inference started.");
  }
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
    setSaved(null);
    reset();show(null);list([]);pick("");
    const inventory=await invoke("native_local_models");
    list(inventory);say(inventory.length?"Local Ollama listed "+inventory.length+" candidates. Choose a model to check it.":
      "Ollama responded but listed no eligible local models. Check the installed text models and retry.");
  }
  async function refresh(){
    show(null);
    const history=await invoke("dream_sessions");
    const result=await dashboard(profiles,roster?roster.desks.map(d=>d.model):model,history,jobId=>invoke("dream_recover",{jobId}),aptitude);
    show(result);return {history,result};
  }
  async function preview(){
    reset();
    verify();
    const test=await prepareTest(desk,worker,model,aptitude);
    const {history}=await refresh();
    if(history.length>=64)throw Error("Dream Desk history full.");
    if(stop.current)return;
    say("Checking the local job slot, memory and Ollama model capabilities…");
    const reply=await invoke("native_preview_first_breath",{test});
    if(stop.current)return;
    verify();
    stage(reviewPreview(test,reply));
    say("Review one local test. No inference has started.");
  }
  async function run(){
    if(!plan||!consent)return;
    const {test}=plan;
    reset();show(null);
    if(await identity(desk,readProfile(desk))!==test.profile||stop.current)throw Error("Profile changed or test stopped.");
    say("One local request in progress. Keep this window open.");
    verify();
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
    {!import.meta.env.VITE_PUBLIC_PAGES&&!aptitude&&<button disabled={busy} className="gold" onClick={click(checkAssignments)}>Check saved roster</button>}{" "}
    <button disabled={busy} onClick={click(connect)}>{roster?"Choose a model manually":"Check local Ollama"}</button>{" "}
    {!roster&&<>
    <select disabled={busy} aria-label="Test model" value={choice} onChange={e=>{reset();show(null);pick(e.target.value);say("Check history or preview a test.");}}>
      <option value="">Choose installed model</option>
      {models.map((m,i)=><option key={i} value={i}>{m.name}</option>)}
    </select>{" "}
    <button disabled={busy||!model} onClick={click(async()=>{reset();await refresh();say("Latest local records checked. No model call.");})}>Check test history</button></>}
    <p ref={status} tabIndex={-1} role="status">{message}</p>
    {rows&&<p>{rows.filter(r=>r.status===(aptitude?"Response recorded":"Exact response")).length} / 12 {aptitude?"recorded":"exact"} · latest attempt per desk {roster?"for its assigned model":"for this model name"} · no mission authority</p>}
    {roster&&<p>Saved roster · revision {roster.snapshot.revision}. Resolve holds in Auto-Assign Brain Models. An exact response applies only to the named desk and fingerprint.</p>}
    <div className="breath-grid">{profiles.map((p,i)=><button key={i} disabled={busy} aria-pressed={index===i}
      onClick={()=>{select(i);reset();say("Desk "+(i+1)+" selected.");}}>
      <strong>{i+1} · {p.name}</strong><span>{jobs[i][0]}</span>{roster&&<span>{roster.desks[i].pin?.name} {roster.desks[i].locked?"· Locked":""}</span>}
      <small>{roster?.desks[i].hold??rows?.[i].status??"Unchecked"}</small></button>)}</div>
    <h3>Desk {desk} · {worker.name} · {worker.role}</h3>
    {roster&&<div className="shift-budget">
      <strong>{roster.desks[index].hold??model.name}</strong>
      <code>{roster.desks[index].pin?.digest}</code>
      {roster.desks[index].basis&&<p>At assignment · {roster.desks[index].basis}</p>}
    </div>}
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
    {!aptitude&&rows&&<details><summary>Private desk report</summary>
      <textarea aria-label="Desk test report" readOnly rows={9} value={JSON.stringify(roster?
        {authority:"none",revision:roster.snapshot.revision,rows:rows.map((r,i)=>({
          ...r,assignment:roster.desks[i].pin,status:roster.desks[i].hold??r.status
        }))}:{authority:"none",model:model.name,digest:model.digest,rows},null,2)}/>
    </details>}
  </section>;
}
