import React,{useState} from "react";
import {useOfficeJob} from "./office-jobs.jsx";
import {nativeOffice} from "./native-planning.jsx";

const scopes={
 designer:"Editable single-canvas layout and critic",architect:"Three-room studio floor plan",
 composer:"Eight-beat monophonic score",engineer:"Ideal educational RC low-pass filter",
 animator:"Seven-keyframe 2D motion",sculptor:"Fixed-topology revolved mesh",
 developer:"Eight supported pure integer expressions",scientist:"Synthetic damped-signal sampling",
 orchestrator:"Five inert tasks, one to three workers"
};
const pretty=v=>JSON.stringify(v,null,2);
export function FoundryLab(){
 const [catalog,setCatalog]=useState(null),[selected,choose]=useState("designer");
 const [brief,setBrief]=useState(""),[receipt,setReceipt]=useState(null);
 const [busy,setBusy]=useState(false),[notice,setNotice]=useState("Load bundled checkpoints to begin.");
 const job=useOfficeJob();
 if(!nativeOffice)return null;
 const model=catalog?.models.find(x=>x.id===selected);
 async function call(request){return job.run("native_foundry",{request:JSON.stringify(request)});}
 async function load(){
  setBusy(true);setReceipt(null);setCatalog(null);
  try{
   const data=await call({operation:"catalog"});
   if(data.authority!=="none"||data.backend!=="rust-cpu"||data.registry?.schema!=="phimada.foundry.registry.v1"||data.models.length!==9||Object.keys(scopes).some(id=>!data.models.some(m=>m.id===id)))throw Error("Unexpected catalog");
   setCatalog(data);choose("designer");setBrief(pretty(data.models.find(m=>m.id==="designer").example));
   setNotice("Nine checkpoint pins and the Rust runtime identity checked. Catalog load does not run inference; reference benchmarks are historical.");
  }catch(e){setNotice(String(e));}finally{setBusy(false);}
 }
 function select(id){choose(id);setBrief(pretty(catalog.models.find(m=>m.id===id).example));setReceipt(null);}
 async function run(e){
  e.preventDefault();setBusy(true);setReceipt(null);
  try{
   if(new TextEncoder().encode(brief).length>8192)throw Error("Brief exceeds 8 KiB.");
   const result=await call({operation:"infer",specialist:selected,brief:JSON.parse(brief)});
   if(result.authority!=="none"||result.backend!=="rust-cpu"||result.native_sha256!==catalog.registry.native_sha256||result.runtime_evidence?.worker_sha256!==catalog.registry.worker_sha256||result.proposal?.specialist!==selected||result.proposal?.checkpoint_sha256!==model.manifest.checkpoint_sha256||result.dispatch_authority!==false||result.merge_authority!==false)throw Error("Unexpected proposal receipt");
   setReceipt(result);setNotice("Native Rust CPU inference completed. Structural checks passed; quality and external truth remain unverified.");
  }catch(e){setNotice(String(e));}finally{setBusy(false);}
 }
 function save(bytes,extension,name="foundry-"+selected){
  const url=URL.createObjectURL(new Blob([bytes],{type:"application/octet-stream"}));
  const a=document.createElement("a");a.href=url;a.download=name+extension;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
 }
 function download(){save(pretty(receipt),"-review.json");}
 function downloadArtifact(){
  const e=receipt.export;
  if(!e||![".svg",".mid",".cir",".obj",".diff"].includes(e.extension))return;
  save(Uint8Array.from(atob(e.base64),c=>c.charCodeAt(0)),e.extension);
 }
 return <section className="tt-panel native-planning">
  <header className="tt-panel-head"><small>FIRST OFFICE R1.3 / NATIVE MODEL REGISTRY</small><h3>Model Foundry Lab</h3></header>
  <p>Nine original specialists. Rust computes on CPU; the bundled adapter retains the original domain validation and exports. No remote calls, training, or fallback to NumPy inference.</p>
  <button type="button" className="tt-primary" disabled={busy} onClick={load}>Verify local model registry</button>
  {job.id&&<button type="button" disabled={job.cancelRequested} onClick={()=>job.cancel().then(ok=>{if(ok)setNotice("Cancellation recorded. Waiting for the bounded worker to settle; its output will not be accepted.");}).catch(e=>setNotice(String(e)))}>Cancel Foundry job</button>}
  <p role="status" className="tt-reality">{notice}</p>
  {catalog&&<><button type="button" disabled={busy} onClick={()=>save(pretty(catalog.registry),".json","foundry-registry")}>Download verified registry snapshot</button><div className="tt-personas">{Object.entries(scopes).map(([id,scope])=><button key={id} type="button" disabled={busy} aria-pressed={selected===id} className={"tt-persona"+(selected===id?" chosen":"")} onClick={()=>select(id)}><strong>Φ{id[0].toUpperCase()+id.slice(1)}</strong><span>{scope}</span><small>{catalog.models.find(m=>m.id===id).manifest.parameters.toLocaleString()} parameters</small></button>)}</div>
  <p className="tt-quiet">Source: {catalog.source_sha} · Checkpoint: {model.manifest.checkpoint_sha256}</p>
  <details><summary>Model and runtime fingerprints</summary><pre className="native-planning-result">{pretty({manifest:model.manifest,worker_sha256:catalog.registry.worker_sha256,native_sha256:catalog.registry.native_sha256,reference_archive_sha256:catalog.registry.reference_archive_sha256})}</pre></details>
  <details><summary>Archived benchmark (not a new test)</summary><pre className="native-planning-result">{pretty(model.reference_evaluation)}</pre></details>
  <form className="native-planning-form" onSubmit={run}>
   <label>Structured brief JSON<textarea rows={12} maxLength={8192} value={brief} disabled={busy} onChange={e=>{setBrief(e.target.value);setReceipt(null);}}/></label>
   <button type="submit" className="tt-primary" disabled={busy}>Run selected specialist</button>
   <button type="button" disabled={busy} onClick={()=>select(selected)}>Restore example brief</button>
  </form></>}
  {receipt&&<article><h4>Validated proposal · {selected}</h4><pre className="native-planning-result">{pretty(receipt)}</pre>
   <button type="button" className="tt-primary" onClick={download}>Download review packet</button>
   {receipt.export&&<button type="button" onClick={downloadArtifact}>Download artifact ({receipt.export.extension})</button>}
   <p>Monday Local / ORI handoff: manually import or paste this packet as a proposal, not an observation or verified belief. No automatic transfer, tool execution, memory promotion, dispatch or merge.</p>
   <label>Portable handoff JSON<textarea readOnly rows={5} value={pretty(receipt)}/></label>
   <button type="button" onClick={()=>setReceipt(null)}>Clear proposal</button></article>}
 </section>;
}
