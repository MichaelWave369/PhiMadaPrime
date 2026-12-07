import React,{useState} from "react";
import {invoke,isTauri} from "@tauri-apps/api/core";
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
  const [busy,setBusy]=useState(false);
  const [notice,setNotice]=useState("Refresh the installed model inventory to begin.");
  const [receipt,setReceipt]=useState(null);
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
    setBusy(true);setReceipt(null);setNotice("Waiting for Ollama. One request at a time; up to 300 seconds per Ollama request.");
    try{
      const result=await invoke("native_plan",{role,model,idea,outputTokens});
      setReceipt(result);
      setNotice(result.completion==="TOKEN_LIMIT_REACHED"
        ?"Incomplete proposal: Ollama reached the token limit. Select a larger budget and regenerate, or narrow the idea."
        :result.completion==="STOP_REPORTED"
          ?"Ollama reported a normal stop. Review the proposal for completeness and accuracy."
          :"Response received, but completion is unconfirmed. Review for missing or unfinished sections.");
    }catch(e){setNotice(String(e));}
    finally{setBusy(false);}
  }
  return <section className="tt-panel native-planning">
    <header className="tt-panel-head"><small>FIRST OFFICE / NATIVE RUST BRIDGE</small>
      <h3>Dream Desk · Local planning</h3></header>
    <p>This room calls the local Ollama API directly through Rust. Choose an existing ThinkTank role and an installed model. It generates a planning proposal, not a running agent or repository job.</p>
    <p className="tt-quiet">The request is sent to the Ollama service on this computer; model residency is reported by that service, not independently verified. Configure Ollama for local-only operation before using sensitive material. No tools, auto-merges, cloud API keys or automatic dispatch. Results remain in this room until you leave or close it.</p>
    <button type="button" className="tt-primary" disabled={busy} onClick={refresh}>Refresh installed models</button>
    <form onSubmit={run} className="native-planning-form">
      <label>ThinkTank role<select value={role} disabled={busy} onChange={e=>setRole(e.target.value)}>
        {OPERATORS.map(p=><option key={p.id} value={p.id}>{p.name} · {p.role}</option>)}</select></label>
      <label>Installed model<select value={model} disabled={busy||!models.length} onChange={e=>setModel(e.target.value)}>
        {!models.length&&<option value="">No model selected</option>}
        {models.map(m=><option key={m} value={m}>{m}</option>)}</select></label>
      <label>Output budget<select value={outputTokens} disabled={busy} onChange={e=>setOutputTokens(Number(e.target.value))}>
        <option value={2048}>2,048 tokens · Quick</option>
        <option value={4096}>4,096 tokens · Standard</option>
        <option value={8192}>8,192 tokens · Extended (more memory and time)</option>
      </select></label>
      <p className="tt-quiet">Thinking models may spend part of the generation budget on reasoning. Extended uses a larger context window; regeneration starts a new proposal.</p>
      <label>Idea or objective<textarea rows={6} value={idea} disabled={busy} maxLength={8192} onChange={e=>setIdea(e.target.value)} placeholder="What should we investigate or build?"/></label>
      <button className="tt-primary" disabled={busy||!model||!idea.trim()||new TextEncoder().encode(idea).length>8192} type="submit">Generate planning proposal</button>
    </form>
    <p role="status" className="tt-reality">{notice}</p>
    {receipt&&<article><h4>Unverified proposal · {receipt.role} / {receipt.model}</h4>
      <p className="tt-quiet">Generation: {receipt.completion==="TOKEN_LIMIT_REACHED"?"Token limit reached (partial)":receipt.completion==="STOP_REPORTED"?"Normal stop reported":"Completion unconfirmed"} · Budget: {receipt.requested_tokens} tokens · Generated: {receipt.generated_tokens??"not reported"}</p>
      <pre className="native-planning-result">{receipt.response.trim()?receipt.response:"No proposal text returned. Try a larger budget or a narrower prompt."}</pre>
      <p className="tt-quiet">Dispatch authority: NONE · Merge authority: NONE</p>
      <button type="button" className="tt-primary" onClick={()=>setReceipt(null)}>Clear proposal</button>
    </article>}
  </section>;
}
