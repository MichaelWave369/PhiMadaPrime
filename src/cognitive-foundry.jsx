import React,{useRef,useState} from "react";
import {useOfficeJob} from "./office-jobs.jsx";
import {invoke} from "@tauri-apps/api/core";
import {nativeOffice} from "./native-planning.jsx";

const encoder=new TextEncoder();
const isHash=value=>typeof value==="string"&&/^[a-f0-9]{64}$/.test(value);
const trusted=event=>event.nativeEvent?.isTrusted===true;
function prettyLabel(value){return String(value??"Not recorded").replaceAll("_"," ");}
function Evidence({title,value}){
  if(value==null)return null;
  return <details><summary>{title}</summary>
    <pre style={{whiteSpace:"pre-wrap",overflowWrap:"anywhere",maxHeight:"23rem",overflow:"auto"}}>
      {JSON.stringify(value,null,2)}
    </pre>
  </details>;
}
function Panel({title,children}){
  return <section className="tt-panel"><header className="tt-panel-head"><h3>{title}</h3></header>
    <div style={{padding:"0.8rem 1rem",overflowWrap:"anywhere"}}>{children}</div>
  </section>;
}
function Fingerprint({label,value}){
  return <div><strong>{label}: </strong>{isHash(value)?<code>{value}</code>:"Not recorded"}</div>;
}
function Comparison({report}){
  const metric=typeof report?.primary_metric==="string"?report.primary_metric:null;
  if(!metric||!report.comparison||typeof report.comparison!=="object")return null;
  const rows=[["candidate","Trained candidate"],["inherited","Inherited checkpoint"],["ridge","Deterministic ridge baseline"]];
  const metricValue=(key,field)=>{
    const v=report.comparison[key]?.[field];
    return Number.isFinite(v)?String(v):"Not measured";
  };
  const validity=key=>{
    const v=report.comparison[key]?.valid_fraction;
    return Number.isFinite(v)&&v>=0&&v<=1?`${Math.round(v*10000)/100}%`:"Not measured";
  };
  return <div style={{overflowX:"auto"}}>
    <table>
      <caption>Isolated holdout comparison{report.lower_is_better===true?" (lower primary error is better)":""}</caption>
      <thead><tr><th scope="col">Model</th><th scope="col">{prettyLabel(metric)}</th><th scope="col">Domain-valid artifacts</th></tr></thead>
      <tbody>{rows.map(([key,label])=><tr key={key}><th scope="row">{label}</th><td>{metricValue(key,metric)}</td><td>{validity(key)}</td></tr>)}</tbody>
    </table>
  </div>;
}
function validSnapshot(view){
  if(!view||!isHash(view.head)||typeof view.current!=="string"||!Array.isArray(view.versions)
    ||!Array.isArray(view.history)||!Array.isArray(view.datasets)
    ||!view.versions.every(v=>typeof v?.id==="string"&&typeof v.label==="string"))
    throw Error("Unexpected local Cognitive Foundry snapshot; no review control opened.");
  return view;
}

export function CognitiveFoundry({onOpenPersonality=()=>{},onOpenIntegrity=()=>{}}){
  const [snapshot,setSnapshot]=useState(null),[message,setMessage]=useState("Load the local research registry to inspect the pinned evidence.");
  const [busy,setBusy]=useState(false),[reason,setReason]=useState("");
  const [preview,setPreview]=useState(null),[confirmed,setConfirmed]=useState(false);
  const lock=useRef(false);
  if(!nativeOffice)return null;

  const click=fn=>event=>{if(trusted(event))fn();};
  function discard(){setPreview(null);setConfirmed(false);}
  const run=async (label,fn)=>{
    if(lock.current)return;
    lock.current=true;setBusy(true);setMessage(label);
    try{await fn();}
    catch(e){setMessage(e instanceof Error?e.message:String(e));}
    finally{lock.current=false;setBusy(false);}
  };
  const load=()=>run("Reading the local evidence…",async()=>{
    discard();
    setSnapshot(validSnapshot(await invoke("native_cognitive_snapshot")));
    setMessage("Local research evidence loaded. No training, model installation, or promotion was started.");
  });
  const current=snapshot?.versions.find(v=>v.id===snapshot.current);
  const latest=snapshot?.history.at(-1);
  const previousId=latest?.kind==="promote"&&latest.to===snapshot?.current?latest.from:null;
  const previous=snapshot?.versions.find(v=>v.id===previousId&&isHash(v.checkpointSha256));
  const hasReason=()=>reason.trim().length>0&&encoder.encode(reason.trim()).length<=240;
  function stage(decision,version){
    if(lock.current||!snapshot||!version||!isHash(version.checkpointSha256)||!hasReason())return;
    if(decision==="promote"&&(version.eligible!==true||version.id===snapshot.current))return;
    if(decision==="rollback"&&(version.id!==previous?.id||version.id===snapshot.current))return;
    setPreview({head:snapshot.head,decision,target:version.id,label:version.label,checkpoint:version.checkpointSha256,reason:reason.trim()});
    setConfirmed(false);
    setMessage("Review the exact checkpoint, decision, and reason below. Nothing has been written yet.");
  }
  const commit=()=>run("Recording your exact local research decision…",async()=>{
    const p=preview;
    const reviewed=snapshot?.versions.find(v=>v.id===p?.target);
    if(!confirmed||!p||p.head!==snapshot?.head||p.checkpoint!==reviewed?.checkpointSha256
      ||p.reason!==reason.trim()||(p.decision==="promote"&&reviewed.eligible!==true)
      ||(p.decision==="rollback"&&p.target!==previous?.id)){
      discard();throw Error("Review no longer matches the exact evidence. Reload before deciding.");
    }
    discard();
    const next=validSnapshot(await invoke("native_cognitive_decide",{
      head:p.head,decision:p.decision,target:p.target,reason:p.reason
    }));
    setSnapshot(next);
    if(next.current!==p.target)throw Error("The returned research pointer does not match the reviewed checkpoint. Reload before deciding.");
    setReason("");
    setMessage("Research pointer updated and decision retained. Live runtime and original checkpoint bytes were not changed.");
  });
  return <div className="tt-main-grid" style={{gridTemplateColumns:"minmax(0,1fr)"}}>
    <Panel title="Cognitive Foundry">
      <p>Private research registry. Checkpoints, personality specifications, memory and approval records are separate. Registry decisions change only a research pointer. The sampling experiment below is isolated from live routing.</p>
      <div className="tt-row-actions"><button type="button" disabled={busy} onClick={click(load)}>Load Cognitive Foundry</button></div>
      <p role="status" aria-live="polite">{message}</p>
    </Panel>
    <SamplingLab/>
    {snapshot&&<>
      <Panel title="Dataset provenance">
        {snapshot.datasets.length?snapshot.datasets.map(d=><article key={d.id} style={{marginBottom:"1rem"}}>
          <h4>{d.label??d.id}</h4>
          <div><strong>Rights: </strong>{typeof d.rights==="string"?d.rights:"See the source and rights record."}</div>
          <div>Training records: {Number.isSafeInteger(d.trainCount)?d.trainCount:"Not recorded"} · Isolated holdout records: {Number.isSafeInteger(d.holdoutCount)?d.holdoutCount:"Not recorded"}</div>
          <Fingerprint label="Training SHA-256" value={d.trainSha256}/>
          <Fingerprint label="Holdout SHA-256" value={d.holdoutSha256}/>
          {Number.isSafeInteger(d.overlap)&&<div><strong>Exact training/holdout overlap:</strong> {d.overlap}</div>}
          <Evidence title="Dataset source and rights record" value={d}/>
        </article>):<p>No licensed dataset registered in the local evidence.</p>}
        <p>Archived chats are not automatically imported or used as training data.</p>
      </Panel>
      <Panel title="Experiment and benchmark evidence">
        <p>Training outcomes are recorded separately from inherited baselines and promotion. A missing run is not a passing result.</p>
        {typeof snapshot.experiment?.outcome==="string"&&<p><strong>Experiment outcome:</strong> {prettyLabel(snapshot.experiment.outcome)}</p>}
        <Fingerprint label="Experiment manifest SHA-256" value={snapshot.experiment?.manifestSha256}/>
        <Fingerprint label="Benchmark report SHA-256" value={snapshot.experiment?.reportSha256}/>
        <Comparison report={snapshot.experiment?.report}/>
        <Evidence title="Pinned experiment manifest and comparisons" value={snapshot.experiment}/>
        <Evidence title="Training admission, hardware and limits" value={snapshot.admission}/>
      </Panel>
      <Panel title="Checkpoint versions and human review">
        <p><strong>Current research pointer:</strong> {current?.label??snapshot.current}.</p>
        <p>Promotion here does not activate an inference backend, touch the original checkpoint, or imply broader authorization.</p>
        <label htmlFor="cf-review-reason">Review reason</label>
        <textarea id="cf-review-reason" rows={3} maxLength={240} value={reason} disabled={busy}
          onChange={event=>{setReason(event.target.value);discard();}}/>
        <p>A reason of up to 240 UTF-8 bytes is required for both promotion and rollback.</p>
        {snapshot.versions.map(v=><article key={v.id} style={{marginBottom:"1rem"}}>
          <h4>{v.label}</h4>
          <div>{prettyLabel(v.kind)} · {v.id===snapshot.current?"Current research pointer":v.eligible===true?"Eligible for human review":"Not eligible for promotion"}</div>
          <Fingerprint label="Checkpoint SHA-256" value={v.checkpointSha256}/>
          {typeof v.detail==="string"&&<p>{v.detail}</p>}
          {v.id!==snapshot.current&&<div className="tt-row-actions"><button type="button"
            disabled={busy||!hasReason()||!isHash(v.checkpointSha256)||v.eligible!==true}
            onClick={click(()=>stage("promote",v))}>Review promotion of {v.label}</button></div>}
        </article>)}
        {previous&&previous.id!==snapshot.current&&<div className="tt-row-actions"><button type="button"
          disabled={busy||!hasReason()} onClick={click(()=>stage("rollback",previous))}>Review rollback to {previous.label}</button></div>}
        {preview&&<section aria-label="Exact checkpoint confirmation" style={{marginTop:"1rem"}}>
          <h4>Confirm {preview.decision==="promote"?"promotion":"rollback"}</h4>
          <p>{preview.label} · {preview.target}</p>
          <Fingerprint label="Exact checkpoint SHA-256" value={preview.checkpoint}/>
          <Fingerprint label="Reviewed registry head" value={preview.head}/>
          <p><strong>Reason: </strong>{preview.reason}</p>
          <label><input type="checkbox" checked={confirmed} disabled={busy}
            onChange={event=>{if(trusted(event))setConfirmed(event.target.checked);}}/>
            I reviewed the exact checkpoint and this local research decision.</label>
          <div className="tt-row-actions">
            <button type="button" disabled={!confirmed||busy} onClick={click(commit)}>Record reviewed decision</button>
            <button type="button" disabled={busy} onClick={click(discard)}>Cancel review</button>
          </div>
        </section>}
      </Panel>
      <Panel title="Decision history">
        {snapshot.history.length?<ol>{snapshot.history.map((e,i)=><li key={e.head??i}>
          <strong>{prettyLabel(e.kind)}</strong> · {e.from??"No prior pointer"} → {e.to??"No target"}
          {e.at!=null&&<> · {String(e.at)}</>}{e.reason&&<p>{e.reason}</p>}
          {isHash(e.head)&&<Fingerprint label="Decision head" value={e.head}/>}
        </li>)}</ol>:<p>No human promotion or rollback has been recorded.</p>}
      </Panel>
      <Panel title="Personality and cognitive integrity">
        <p>The portable personality specification is not a checkpoint or a grant. It does not convert conversation history into training data.</p>
        <Evidence title="Versioned personality specification" value={snapshot.personality}/>
        <p>Monday candidate results in this registry are unscored unless a completed local comparison is recorded in the separate Personality Lab. No ranking or fine-tune is started here.</p>
        {typeof snapshot.monday?.state==="string"&&<p><strong>Monday evaluation:</strong> {prettyLabel(snapshot.monday.state)}</p>}
        <Evidence title="Monday evaluation readiness and limitations" value={snapshot.monday}/>
        <div className="tt-row-actions">
          <button type="button" onClick={click(onOpenPersonality)}>Open Personality Lab</button>
          <button type="button" onClick={click(onOpenIntegrity)}>Open ORI integrity experiments</button>
        </div>
      </Panel>
    </>}
  </div>;
}

function SamplingLab(){
  const job=useOfficeJob();
  const [view,setView]=useState(null),[notice,setNotice]=useState("");
  const run=action=>async event=>{
    if(!trusted(event)||job.id)return;
    setNotice("Checking the fixed local experiment…");
    try{
      const result=await job.run("native_sampling_lab",{action});
      if(result.authority!=="none"||!isHash(result.dataset)||result.train!==96||result.holdout!==24||
        (action==="train"&&!result.checkpoint)||
        (result.checkpoint&&(!isHash(result.checkpoint_sha256)||result.checkpoint.dataset!==result.dataset||
         result.checkpoint.authority!=="none"||result.checkpoint.denominator!==720000)))
        throw Error("Unexpected sampling record. No checkpoint accepted.");
      setView(result);
      setNotice(result.checkpoint?"Research checkpoint verified against the independent reference. No activation.":
        "Dataset verified. Training requires a separate click.");
    }catch(e){setView(null);setNotice(e instanceof Error?e.message:String(e));}
  };
  const record=view?.checkpoint;
  const score=key=>(record[key]/record.denominator).toFixed(6);
  return <Panel title="PhiScientist · Sampling experiment">
    <p>Fit a small linear model for a synthetic damped signal. Five features predict normalized rate, window and repetition targets. CPU only, 80 fixed passes. This experiment cannot replace an installed specialist.</p>
    <p>PhiBot MIT generator · 96 training rows · 24 held out · zero repeated feature vectors. All examples use the same synthetic teacher. No personal data.</p>
    <div className="tt-row-actions">
      <button type="button" disabled={!!job.id||!!view} onClick={run("register")}>Register synthetic dataset</button>
      <button type="button" disabled={!!job.id} onClick={run("open")}>Reopen sampling records</button>
      {view&&!record&&<button type="button" disabled={!!job.id} onClick={run("train")}>Train once on CPU and save checkpoint</button>}
    </div>
    <p role="status">{notice}</p>
    {view&&<Fingerprint label="Dataset SHA-256" value={view.dataset}/>}
    {record&&<>
      <p>Held-out normalized mean absolute error · {score("holdout_absolute_error")} for the fitted model · {score("mean_baseline_error")} for the training mean. Lower is better.</p>
      <Fingerprint label="Research checkpoint SHA-256" value={view.checkpoint_sha256}/>
      <Evidence title="Weights and evaluation" value={record}/>
    </>}
  </Panel>;
}
