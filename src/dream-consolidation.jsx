import React,{useEffect,useRef,useState} from "react";
import {invoke} from "@tauri-apps/api/core";
import {consolidateDream} from "./dream-consolidation.mjs";

export function DreamConsolidation({history,disabled}){
  const [ids,pick]=useState([]),[note,write]=useState(""),[preview,show]=useState(null);
  const [busy,setBusy]=useState(false),[notice,say]=useState("");
  const alive=useRef(false),pending=useRef(false);
  useEffect(()=>{alive.current=true;return()=>{alive.current=false;};},[]);
  const act=fn=>async e=>{
    if(!e.nativeEvent.isTrusted||pending.current||disabled)return;
    pending.current=true;setBusy(true);say("");
    try{await fn();}catch(err){if(alive.current)say(String(err));}
    finally{pending.current=false;if(alive.current)setBusy(false);}
  };
  async function projected(){
    const current=await invoke("dream_sessions");
    if(!Array.isArray(current))throw Error("Dream Desk history unavailable.");
    const bundles=[];
    for(const jobId of ids){
      const matches=current.filter(r=>r.job_id===jobId);
      if(matches.length!==1||matches[0].outcome==="in_progress")throw Error("A selected source is missing, duplicate or still active.");
      const bundle=await invoke("dream_recover",{jobId,educationWitness:true});
      const row=matches[0],start=bundle?.start?.data;
      if(start?.job_id!==jobId||start.request?.session_id!==row.session_id||
        (bundle.finish?.data?.admission?.outcome??"interrupted_unconfirmed")!==row.outcome)
        throw Error("Saved request changed. Refresh and review again.");
      bundles.push(bundle);
    }
    return consolidateDream(bundles,note.trim());
  }
  async function prepare(){
    show(null);
    const raw=await projected();
    if(alive.current){show({raw,packet:JSON.parse(raw)});say("Experience preview ready. Nothing saved or promoted.");}
  }
  async function download(){
    if(await projected()!==preview.raw)throw Error("Selected evidence changed. Preview again.");
    if(!alive.current)return;
    const u=URL.createObjectURL(new Blob([preview.raw],{type:"application/json"}));
    const a=document.createElement("a");a.href=u;a.download="dream-"+preview.packet.sha256.slice(0,12)+".phiexperience";a.click();
    setTimeout(()=>URL.revokeObjectURL(u),1000);
    say("Private experience download requested · "+preview.packet.sha256);
  }
  return <details className="academy-results">
    <summary>Consolidate Dream Desk experience</summary>
    <p>Select up to four saved requests. The private export contains original prompts and replies, including incomplete results if retained. Your note is an interpretation, not a verified fact or a Memory Gate write.</p>
    <fieldset disabled={disabled||busy}>
      {history.filter(r=>r.outcome!=="in_progress").map(r=><label key={r.job_id}>
        <input type="checkbox" checked={ids.includes(r.job_id)} disabled={!ids.includes(r.job_id)&&ids.length>=4}
          onChange={e=>{pick(e.target.checked?[...ids,r.job_id]:ids.filter(id=>id!==r.job_id));show(null);say("");}}/>
        {r.role} / {r.model} · {r.outcome} · request {r.job_id.slice(0,8)}
      </label>)}
      <label>Human interpretation<textarea rows={3} maxLength={1000} value={note} onChange={e=>{write(e.target.value);show(null);say("");}}/></label>
      <button type="button" disabled={!ids.length||!note.trim()} onClick={act(prepare)}>Preview experience archive</button>
      {preview&&<section>
        {preview.packet.body.sources.map(({observation:o})=><p key={o.jobId}>{o.model} · {o.outcome} · {o.completion??"no proposal"}
          <code>{o.finishSha256??o.startSha256}</code></p>)}
        <p>Unverified human note: {preview.packet.body.interpretation.text}</p>
        <code>{preview.packet.sha256}</code>
        <button type="button" onClick={act(download)}>Download private experience archive</button>
      </section>}
    </fieldset>
    <p role="status">{notice}</p>
  </details>;
}
