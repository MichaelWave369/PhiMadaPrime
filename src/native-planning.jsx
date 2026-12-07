import React,{useEffect,useState} from "react";
import {invoke,isTauri} from "@tauri-apps/api/core";
import {useOfficeJob} from "./office-jobs.jsx";
import {DreamMarkdown} from "./dream-markdown.jsx";
import {OPERATORS} from "./thinktank-model.mjs";

export const nativeOffice = isTauri();

export function installNativeLinks() {
  if(!nativeOffice) return;
  document.addEventListener("click",event=>{
    const link=event.target instanceof Element?event.target.closest("a[href]"):null;
    if(!link||!event.isTrusted||event.defaultPrevented) return;
    let url;
    try { url=new URL(link.href); } catch { return; }
    if(url.protocol!=="https:")return;
    event.preventDefault();
    invoke("open_external",{url:url.href}).catch(()=>alert("Unable to open this HTTPS link in the system browser."));
  });
}

export function NativePlanning() {
  const [models,setModels]=useState([]);
  const [model,setModel]=useState("");
  const [role,setRole]=useState("brainc");
  const [idea,setIdea]=useState("");
  const [outputTokens,setOutputTokens]=useState(4096);
  const [mode,setMode]=useState("cpu");
  const [sessionId,setSessionId]=useState(()=>crypto.randomUUID());
  const [reviewObjective,setReviewObjective]=useState("");
  const [history,setHistory]=useState([]);
  const [historyError,setHistoryError]=useState("");
  const [busy,setBusy]=useState(false);
  const [notice,setNotice]=useState("Refresh the installed model inventory to begin.");
  const [receipt,setReceipt]=useState(null);
  const job=useOfficeJob();
  async function reloadHistory(){
    try {setHistory(await invoke("dream_sessions"));setHistoryError("");}
    catch(e){setHistoryError(String(e));}
  }
  useEffect(()=>{void reloadHistory();},[]);
  async function recover(jobId){
    setBusy(true);
    try{
      const record=await invoke("dream_recover",{jobId});
      const start=record.start.data;
      setSessionId(start.request.session_id);
      setReviewObjective("");
      setIdea(start.request.idea);
      setRole(start.request.role);
      setOutputTokens(start.request.output_tokens);
      setMode(start.request.mode);
      setModel(models.includes(start.request.model)?start.request.model:"");
      const saved=record.finish?.data?.proposal;
      setReceipt(saved?{...saved,job_receipt:record.finish.data.admission}:null);
      setNotice(saved?"Saved proposal recovered. Nothing was sent to Ollama."
        :record.finish?.data?.admission?.outcome||"No completed proposal in this record. Nothing was restarted.");
    }catch(e){setNotice(String(e));}
    finally{setBusy(false);}
  }
  async function stageReview(jobId){
    setBusy(true);
    try {
      await invoke("dream_stage_review",{jobId,objective:reviewObjective});
      setNotice("Review draft saved in Round Table as Dream Desk review. No participant was called.");
    }catch(e){setNotice(String(e));}
    finally{setBusy(false);}
  }
  async function save(jobId){
    setBusy(true);
    try{
      const fingerprint=await invoke("dream_export",{jobId});
      if(fingerprint)setNotice("Private JSON export saved. SHA-256: "+fingerprint);
    }catch(e){setNotice(String(e));}
    finally{setBusy(false);}
  }
  async function refresh(){
    if(busy)return;
    setBusy(true);setModels([]);setModel("");setNotice("Checking Ollama at 127.0.0.1:11434…");
    try {
      const found=await invoke("native_models");
      setModels(found);setModel(found.includes("qwen3:4b")?"qwen3:4b":found[0]||"");
      setNotice(found.length?"Inventory reported by the local Ollama endpoint.":"No eligible installed models reported.");
    }catch(e){setNotice(String(e));}
    finally{setBusy(false);}
  }
  async function run(event) {
    event.preventDefault();
    if(busy||!model||!idea.trim())return;
    setBusy(true);setReceipt(null);setReviewObjective("");setNotice("Waiting for local Ollama. Generation has a 300-second deadline.");
    try{
      const result=await job.run("native_plan",{role,model,idea,outputTokens,mode,sessionId});
      setReceipt(result);
      setNotice(result.completion==="TOKEN_LIMIT_REACHED"
        ?"Incomplete proposal: Ollama reached the token limit. Select a larger budget and regenerate, or narrow the idea."
        :result.completion==="STOP_REPORTED"
          ?"Ollama reported a normal stop. Review the proposal for completeness and accuracy."
          :"Response received, but completion is unconfirmed. Review for missing or unfinished sections.");
    }catch(e){setNotice(String(e));}
    finally{await reloadHistory();setBusy(false);}
  }
  return <section className="tt-panel native-planning">
    <header className="tt-panel-head"><small>FIRST OFFICE R4.0 / NATIVE RUST BRIDGE</small>
      <h3>Dream Desk · Local planning</h3></header>
    <p>This room calls the local Ollama API directly through Rust. Choose an existing ThinkTank role and an installed model. It generates a planning proposal, not a running agent or repository job.</p>
    <p className="tt-quiet">CPU is the default; Automatic lets Ollama choose; GPU preferred requests offload but can fall back. Provider placement and model bytes are not independently verified. Configure Ollama for local-only operation before using sensitive material. Prompts and raw proposals are stored in this local profile. No tools, auto-merges, cloud API keys or automatic dispatch.</p>
    <button type="button" className="tt-primary" disabled={busy} onClick={refresh}>Refresh installed models</button>
    <form onSubmit={run} className="native-planning-form">
      <label>ThinkTank role<select value={role} disabled={busy} onChange={e=>setRole(e.target.value)}>
        {OPERATORS.map(p=><option key={p.id} value={p.id}>{p.name} · {p.role}</option>)}</select></label>
      <label>Installed model<select value={model} disabled={busy||!models.length} onChange={e=>setModel(e.target.value)}>
        {!models.length&&<option value="">No model selected</option>}
        {models.map(m=><option key={m} value={m}>{m}</option>)}</select></label>
      <label>Device mode<select value={mode} disabled={busy} onChange={e=>setMode(e.target.value)}>
        <option value="cpu">CPU only requested</option>
        <option value="automatic">Automatic (provider decides)</option>
        <option value="gpu_preferred">GPU preferred (not guaranteed)</option>
      </select></label>
      <label>Output budget<select value={outputTokens} disabled={busy} onChange={e=>setOutputTokens(Number(e.target.value))}>
        <option value={2048}>2,048 tokens · Quick</option>
        <option value={4096}>4,096 tokens · Standard</option>
        <option value={8192}>8,192 tokens · Extended (more memory and time)</option>
      </select></label>
      <p className="tt-quiet">Thinking models may spend part of the generation budget on reasoning. Extended uses a larger context window; regeneration starts a new proposal.</p>
      <label>Idea or objective<textarea rows={6} value={idea} disabled={busy} maxLength={8192} onChange={e=>setIdea(e.target.value)} placeholder="What should we investigate or build?"/></label>
      <button className="tt-primary" disabled={busy||!model||!idea.trim()||new TextEncoder().encode(idea).length>8192} type="submit">Generate planning proposal</button>
    </form>
    {job.id&&<button type="button" disabled={job.cancelRequested} onClick={()=>job.cancel().then(ok=>{if(ok)setNotice("Cancellation recorded. Output will be discarded; Ollama worker stop cannot be confirmed.");}).catch(e=>setNotice(String(e)))}>Cancel planning job</button>}
    <p role="status" className="tt-reality">{notice}</p>
    {receipt&&<article><h4>Unverified proposal · {receipt.role} / {receipt.model}</h4>
      <p className="tt-quiet">Generation: {receipt.completion==="TOKEN_LIMIT_REACHED"?"Token limit reached (partial)":receipt.completion==="STOP_REPORTED"?"Normal stop reported":"Completion unconfirmed"} · Budget: {receipt.requested_tokens} tokens · Generated: {receipt.generated_tokens??"not reported"}</p>
      <DreamMarkdown raw={receipt.response}/>
      <details><summary>Raw generated text</summary><pre className="native-planning-result">{receipt.response}</pre></details>
      {receipt.runtime&&<p className="tt-quiet">
        Mode: {receipt.runtime.mode} · Context requested: {receipt.runtime.requested_context_tokens} ·
        Request: {receipt.runtime.request_wall_ms} ms ·
        Provider load: {ms(receipt.runtime.provider_timing_ns?.load_duration)} ·
        Provider generation: {ms(receipt.runtime.provider_timing_ns?.eval_duration)} ·
        {receipt.runtime.generation_tokens_per_second?.toFixed(2)??"not reported"} tokens/s ·
        Provider VRAM residency: {mib(receipt.runtime.provider_reported_residency?.size_vram)}
      </p>}
      <p className="tt-quiet">Dispatch authority: NONE · Merge authority: NONE. Model digest advertised before this request: {receipt.observed_model_digest??"not reported"}.</p>
      {receipt.completion==="STOP_REPORTED"&&receipt.job_receipt&&<div>
        <label>Round Table review objective <input value={reviewObjective} maxLength={900} disabled={busy}
          placeholder="Describe what to review; raw model text is not shared."
          onChange={e=>setReviewObjective(e.target.value)}/></label>
        <button type="button" disabled={busy||!reviewObjective.trim()} onClick={()=>stageReview(receipt.job_receipt.job_id)}>Stage review draft only</button>
      </div>}
      <button type="button" disabled={busy||!receipt.job_receipt} onClick={()=>save(receipt.job_receipt.job_id)}>Export private JSON</button>
      <button type="button" className="tt-primary" onClick={()=>setReceipt(null)}>Close proposal view</button>
    </article>}
    <section aria-label="Local Dream Desk history">
      <h4>Local session history</h4>
      <button type="button" disabled={busy} onClick={()=>{setSessionId(crypto.randomUUID());setIdea("");setReceipt(null);setNotice("New local session. Earlier requests are retained.");}}>New session</button>
      <button type="button" disabled={busy} onClick={reloadHistory}>Refresh session history</button>
      {historyError&&<p role="alert">{historyError}</p>}
      {!history.length&&!historyError&&<p className="tt-quiet">No saved requests.</p>}
      {history.length>0&&<ul>{history.map(row=><li key={row.job_id}>
        <button type="button" disabled={busy} onClick={()=>recover(row.job_id)}>{row.role} / {row.model} · {row.outcome.replaceAll("_"," ")} · {new Date(row.requested_unix_ms).toLocaleString()} · session {row.session_id.slice(0,8)}</button>
      </li>)}</ul>}
    </section>
  </section>;
}

const ms=ns=>Number.isFinite(ns)?(ns/1e6).toFixed(2)+" ms":"not reported";
const mib=bytes=>Number.isFinite(bytes)?(bytes/1048576).toFixed(1)+" MiB":"not reported";
