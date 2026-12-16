import {deskDefault} from "./staffing.mjs";
import React,{useEffect,useState} from "react";
import {Channel,invoke,isTauri} from "@tauri-apps/api/core";
import {AttachEvidence} from "./desk-inbox.jsx";
import {useOfficeJob} from "./office-jobs.jsx";
import {DreamMarkdown} from "./dream-markdown.jsx";
import {DreamConsolidation} from "./dream-consolidation.jsx";
import {OPERATORS} from "./thinktank-model.mjs";

import {readDefaults,saveDefaults,chooseModel,asContext} from "./dream-settings.mjs";
import "./sovereign.css";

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

export function NativePlanning({assignment,onDraft,inbox,onRoleChange}) {
  const academy=import.meta.env.VITE_PUBLIC_PAGES?null:assignment?.academy;
  const transfer=academy?.transfer;
  const [defaults]=useState(()=>academy?.session?{...readDefaults(),temperature:0,conversation:true,mode:"automatic",outputTokens:2048,context:8192}:readDefaults());
  const [originDesk,setOriginDesk]=useState(assignment?.desk?assignment:null);
  const [context,setContext]=useState(defaults?.context??8192);
  const [temperature,setTemperature]=useState(defaults?.temperature??3);
  const [conversation,setConversation]=useState(academy?true:defaults?.conversation??false);
  const [instructions,setInstructions]=useState(academy?.instructions??"");
  const [prior,setPrior]=useState([]);
  const [partial,setPartial]=useState("");
  const [completedPrompt,setCompletedPrompt]=useState("");
  const [models,setModels]=useState([]);
  const [model,setModel]=useState("");
  const [role,setRole]=useState(assignment?.role??defaults?.role??"brainc");
  useEffect(()=>{onRoleChange?.(role);},[role,onRoleChange]);
  const [idea,setIdea]=useState(assignment?.idea??"");
  const [outputTokens,setOutputTokens]=useState(defaults?.outputTokens??4096);
  const [mode,setMode]=useState(defaults?.mode??"cpu");
  const [sessionId,setSessionId]=useState(()=>academy?.session??assignment?.id??crypto.randomUUID());
  const [reviewObjective,setReviewObjective]=useState("");
  const [history,setHistory]=useState([]);
  const [historyError,setHistoryError]=useState("");
  const [busy,setBusy]=useState(false);
  const [notice,setNotice]=useState("Refresh the installed model inventory to begin.");
  const [receipt,setReceipt]=useState(null);
  const job=useOfficeJob();
  const selected=models.find(m=>m.name===model);
  const inputBytes=new TextEncoder().encode(idea).length;
  const prefs={role,model,digest:selected?.digest,mode,context,outputTokens,temperature,conversation};
  async function reloadHistory(){
    try {const rows=await invoke("dream_sessions");if(!Array.isArray(rows))throw Error("Local history unavailable.");setHistory(rows);setHistoryError("");}
    catch(e){setHistoryError(String(e));}
  }
  useEffect(()=>{void reloadHistory();void refresh((transfer?{model:transfer.name,digest:transfer.digest}:null)??(!import.meta.env.VITE_PUBLIC_PAGES&&assignment?.desk?deskDefault(localStorage,assignment.desk):null)??(defaults?.model?defaults:null));},[]);
  async function continueWith(jobId){
    setBusy(true);
    try{
      const item=asContext(await invoke("dream_recover",{jobId}),sessionId);
      const next=prior.filter(p=>p.job_id!==item.job_id);
      if(next.length>=4)throw Error("Remove an exchange before adding another.");
      setPrior([...next,item]);setIdea("");setConversation(true);
      setNotice("Check the selected context above your next message. Nothing has been sent.");
      document.querySelector("#dream-message")?.scrollIntoView({block:"center"});
    }catch(e){setNotice(String(e));}finally{setBusy(false);}
  }
  async function residency(load){
    if(busy||!selected)return;
    setBusy(true);setNotice(load?"Requesting CPU preload…":"Requesting unload…");
    try{
      const result=await job.run("native_residency",{model,digest:selected.digest,load});
      setNotice("Ollama acknowledged "+result.reported+". "+(result.resident?"Matching residency observed.":"No matching residency confirmed."));
    }catch(e){setNotice(String(e));}finally{setBusy(false);}
  }
  function remember(){
    try{saveDefaults(prefs);setNotice("Saved model fingerprint, role and generation controls for this desktop profile.");}
    catch{setNotice("Desktop preferences could not be saved.");}
  }
  async function recover(jobId){
    setBusy(true);
    try{
      const record=await invoke("dream_recover",{jobId});
      const start=record.start.data;
      const sameTask=assignment?.id&&start.request.session_id===assignment.id&&
        start.request.role===assignment.role&&start.request.idea===assignment.idea;
      setOriginDesk(sameTask?assignment:null);setSessionId(start.request.session_id);
      setReviewObjective("");
      setIdea(start.request.idea);
      setRole(start.request.role);
      setOutputTokens(start.request.output_tokens);
      setMode(start.request.mode);
      const s=start.request.settings;
      setModel(models.find(m=>m.name===start.request.model&&(!s||s.digest===m.digest))?.name??"");
      setContext(s?.context??(start.request.output_tokens===8192?16384:8192));
      setTemperature(s?.temperature_tenths??3);setConversation(s?.conversation??false);
      setInstructions(s?.instructions??"");setCompletedPrompt(start.request.idea);
      setPrior([]);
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
  async function refresh(pin){
    if(busy)return;
    setBusy(true);setModels([]);setModel("");setNotice("Checking Ollama at 127.0.0.1:11434…");
    try {
      const found=await invoke("native_local_models");
      if(!Array.isArray(found))throw Error("Ollama inventory unavailable.");
      const pick=chooseModel(found,pin);
      setModels(found);setModel(pick);
      if(!pick&&pin&&found.length){setNotice("The saved model is missing or changed. Choose a model explicitly.");return;}
      setNotice(found.length?"Inventory reported by the local Ollama endpoint.":"No eligible installed models reported.");
    }catch(e){setNotice(String(e));}
    finally{setBusy(false);}
  }
  async function run(event) {
    event.preventDefault();
    if(busy||!selected||!idea.trim()||history.length>=64)return;
    if(transfer&&(selected.name!==transfer.name||selected.digest!==transfer.digest||role!==assignment.role||
      idea!==academy.examPrompt||sessionId!==academy.session||!conversation||prior.length||instructions!==""||
      context!==8192||temperature!==0||outputTokens!==2048||mode!=="automatic")){
      setNotice("Transfer exam settings changed. Restage the exact exam from Academy.");return;
    }
    setBusy(true);setReceipt(null);setReviewObjective("");setNotice("Waiting for local Ollama. Generation has a 300-second deadline.");
    let listening=true;
    setPartial("");
    try{
      if(transfer){
        const rows=await invoke("dream_sessions");
        if(!Array.isArray(rows)||rows.length>=64||rows.some(row=>row.session_id===sessionId))
          throw Error("Transfer exam already attempted or Dream Desk history is unavailable or full.");
      }
      const onText=new Channel();
      onText.onmessage=delta=>{if(listening&&typeof delta==="string")setPartial(x=>x+delta);};
      const settings={digest:selected.digest,conversation,context,temperature_tenths:temperature,instructions,
        prior:prior.map(({job_id,finish_sha256})=>({job_id,finish_sha256}))};
      const result=await job.run("native_plan",{role,model,idea,outputTokens,mode,sessionId,settings,onText});
      setCompletedPrompt(idea);
      setReceipt(result);
      setNotice(result.completion==="TOKEN_LIMIT_REACHED"
        ?"Incomplete proposal: Ollama reached the token limit. Select a larger budget and regenerate, or narrow the idea."
        :result.completion==="STOP_REPORTED"
          ?"Ollama reported a normal stop. Review the proposal for completeness and accuracy."
          :"Response received, but completion is unconfirmed. Review for missing or unfinished sections.");
    }catch(e){setNotice(String(e));}
    finally{listening=false;setPartial("");await reloadHistory();setBusy(false);}
  }
  return <section className="tt-panel native-planning">
    <header className="tt-panel-head"><small>SOVEREIGN OFFICE · LOCAL MODELS</small>
      <h3>Dream Desk</h3></header>
    {originDesk&&<p className="desk-handoff">From desk {originDesk.desk} · {originDesk.worker}. Review the role, model and brief before sending.</p>}
    {!import.meta.env.VITE_PUBLIC_PAGES&&originDesk?.academy&&<details open className="desk-handoff">
      <summary>Academy · {originDesk.academy.arm} · Review before sending</summary>
      <p>{instructions||"Baseline · no course instructions."}</p>
    </details>}
    {originDesk?.id&&inbox&&<p className="desk-handoff">A normally stopped reply to the saved role and exact brief can be linked back to this task.</p>}
    <div className="sovereign-body">
    <div className="sovereign-status">
      <div><strong>Ollama · 127.0.0.1:11434</strong><p>{models.length} eligible tags · {history.length}/64 saved requests</p></div>
      <button type="button" disabled={busy} onClick={()=>refresh(selected?prefs:null)}>Refresh installed models</button>
    </div>
    <p className="tt-quiet">Messages and replies stay in your local profile. Use a local-only Ollama service. CPU is the default. Device requests do not verify placement.</p>
    <form onSubmit={run} className="native-planning-form">
      <div className="sovereign-fields">
      <label>Installed model<select value={model} disabled={busy||!models.length} onChange={e=>setModel(e.target.value)}>
        {!model&&<option value="">Select a model</option>}
        {models.map(m=><option key={m.name} value={m.name}>{m.name} · {mib(m.bytes)}</option>)}</select></label>
      <label>ThinkTank role<select value={role} disabled={busy} onChange={e=>setRole(e.target.value)}>
        {OPERATORS.map(p=><option key={p.id} value={p.id}>{p.name} · {p.role}</option>)}</select></label>
      <label>Task<select value={conversation?"chat":"plan"} disabled={busy} onChange={e=>setConversation(e.target.value==="chat")}>
        <option value="plan">Planning proposal</option><option value="chat">Conversation</option></select></label>
      <label>Device mode<select value={mode} disabled={busy} onChange={e=>setMode(e.target.value)}>
        <option value="cpu">CPU only requested</option>
        <option value="automatic">Automatic (provider decides)</option>
        <option value="gpu_preferred">GPU preferred (not guaranteed)</option>
      </select></label>
      <label>Output budget<select value={outputTokens} disabled={busy} onChange={e=>{const n=Number(e.target.value);setOutputTokens(n);setContext(c=>Math.max(c,n*2));}}>
        <option value={2048}>2,048 tokens · Quick</option>
        <option value={4096}>4,096 tokens · Standard</option>
        <option value={8192}>8,192 tokens · Extended (more memory and time)</option>
      </select></label>
      <label>Context window<select value={context} disabled={busy} onChange={e=>setContext(Number(e.target.value))}>
        {[4096,8192,16384].filter(n=>n>=outputTokens*2).map(n=><option key={n} value={n}>{n.toLocaleString()} tokens</option>)}</select></label>
      </div>
      <details><summary>Model details, preferences and memory use</summary>
        <p>{selected?.family} · {selected?.quantization} · manifest <code>{selected?.digest??"unavailable"}</code></p>
        <label>Temperature · {(temperature/10).toFixed(1)}<input type="range" min="0" max="10" value={temperature} disabled={busy} onChange={e=>setTemperature(Number(e.target.value))}/></label>
        <label>Response instructions for this request<textarea rows={2} value={instructions} disabled={busy} maxLength={1024} onChange={e=>setInstructions(e.target.value)}/></label>
        <p>Instructions are saved with this request. Saving defaults excludes all message text. Unloading affects the selected model on the shared local service.</p>
        <div className="sovereign-buttons">
          <button type="button" disabled={busy||!selected} onClick={remember}>Save defaults</button>
          <button type="button" disabled={busy||!selected} onClick={()=>residency(true)}>Preload on CPU for 2 min</button>
          <button type="button" disabled={busy||!selected} onClick={()=>residency(false)}>Unload selected model</button>
        </div>
      </details>
      {prior.length>0&&<fieldset><legend>Selected context for {model||"the next model"}</legend>
        {prior.map((p,i)=><details key={p.job_id}><summary>{i+1} · {p.model} · {p.question.slice(0,72)}</summary>
          <pre className="native-planning-result">{p.question}{"\n\n"}{p.answer}</pre>
          <button type="button" disabled={busy} onClick={()=>setPrior(old=>old.filter(item=>item.job_id!==p.job_id))}>Remove from context</button>
        </details>)}
        <button type="button" disabled={busy} onClick={()=>setPrior([])}>Clear selected context</button>
      </fieldset>}
      <label>Idea or objective<textarea id="dream-message" rows={4} value={idea} disabled={busy} maxLength={8192} onChange={e=>setIdea(e.target.value)} placeholder="What should we investigate or build?"/></label>
      <small>{inputBytes}/8,192 bytes · {prior.length} selected exchanges · Session {sessionId.slice(0,8)}</small>
      <button className="tt-primary" disabled={busy||!selected||!idea.trim()||inputBytes>8192||history.length>=64} type="submit">{conversation?"Send local message":"Generate planning proposal"}</button>
    </form>
    {partial&&job.id&&!job.cancelRequested&&<section aria-label="Live response"><strong>Streaming · provisional</strong><pre className="native-planning-result">{partial}</pre></section>}
    {job.id&&<button type="button" disabled={job.cancelRequested} onClick={()=>job.cancel().then(ok=>{if(ok)setNotice("Cancellation recorded. Output will be discarded; Ollama worker stop cannot be confirmed.");}).catch(e=>setNotice(String(e)))}>Cancel planning job</button>}
    <p role="status" className="tt-reality">{notice}</p>
    {receipt&&<article><p className="sovereign-question">{completedPrompt}</p><h4>Unverified proposal · {receipt.role} / {receipt.model}</h4>
      <p className="tt-quiet">Generation: {receipt.completion==="TOKEN_LIMIT_REACHED"?"Token limit reached (partial)":receipt.completion==="STOP_REPORTED"?"Normal stop reported":"Completion unconfirmed"} · Budget: {receipt.requested_tokens} tokens · Generated: {receipt.generated_tokens??"not reported"}</p>
      <DreamMarkdown raw={receipt.response}/>
      <details><summary>Raw generated text</summary><pre className="native-planning-result">{receipt.response}</pre></details>
      {receipt.runtime&&<p className="tt-quiet">
        Mode: {receipt.runtime.mode} · Context requested: {receipt.runtime.requested_context_tokens} ·
        First visible text: {receipt.runtime.first_text_ms??"—"} ms · Request: {receipt.runtime.request_wall_ms} ms ·
        Provider load: {ms(receipt.runtime.provider_timing_ns?.load_duration)} ·
        Provider generation: {ms(receipt.runtime.provider_timing_ns?.eval_duration)} ·
        {receipt.runtime.generation_tokens_per_second?.toFixed(2)??"not reported"} tokens/s ·
        Provider VRAM residency: {mib(receipt.runtime.provider_reported_residency?.size_vram)}
      </p>}
      <p className="tt-quiet">Dispatch authority: NONE · Merge authority: NONE. Model digest advertised before this request: {receipt.observed_model_digest??"not reported"}.</p>
      {receipt.completion==="STOP_REPORTED"&&receipt.job_receipt&&<div>
        {originDesk?.id&&inbox&&<AttachEvidence key={receipt.job_receipt.job_id} inbox={inbox} link={originDesk}
          action={{kind:"reply",jobId:receipt.job_receipt.job_id}} disabled={busy||completedPrompt!==originDesk.idea||receipt.role!==originDesk.role}>
          Link this reply to desk {originDesk.desk}
        </AttachEvidence>}
        <button type="button" className="tt-primary" disabled={busy} onClick={()=>continueWith(receipt.job_receipt.job_id)}>Continue with this exchange</button>
        {onDraft&&typeof receipt.response==="string"&&<button type="button" disabled={busy} onClick={e=>{
          if(e.nativeEvent.isTrusted)onDraft(receipt.response);
        }}>Draft project document</button>}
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
      {!import.meta.env.VITE_PUBLIC_PAGES&&<DreamConsolidation history={history} disabled={busy}/>}
      <button type="button" disabled={busy} onClick={()=>{setOriginDesk(null);setSessionId(crypto.randomUUID());setIdea("");setReceipt(null);setPrior([]);setInstructions("");setReviewObjective("");setNotice("New local session. Earlier requests are retained.");}}>New session</button>
      <button type="button" disabled={busy} onClick={reloadHistory}>Refresh session history</button>
      {historyError&&<p role="alert">{historyError}</p>}
      {!history.length&&!historyError&&<p className="tt-quiet">No saved requests.</p>}
      {history.length>0&&<ul>{history.map(row=><li key={row.job_id}>
        <button type="button" disabled={busy} onClick={()=>recover(row.job_id)}>{assignment?.id&&row.session_id===assignment.id?"Desk "+assignment.desk+" task · ":""}{row.role} / {row.model} · {row.outcome.replaceAll("_"," ")} · {new Date(row.requested_unix_ms).toLocaleString()} · session {row.session_id.slice(0,8)}</button>
      </li>)}</ul>}
    </section>
    </div>
  </section>;
}

const ms=ns=>Number.isFinite(ns)?(ns/1e6).toFixed(2)+" ms":"not reported";
const mib=bytes=>Number.isFinite(bytes)?(bytes/1048576).toFixed(1)+" MiB":"not reported";
