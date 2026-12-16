import React,{useEffect,useRef,useState} from "react";
import {invoke} from "@tauri-apps/api/core";
import {inspectInbox} from "./xi-inbox.mjs";

const actions={unread:["review","Mark reviewed"],reviewed:["archive","Archive locally"],archived:["reopen","Reopen locally"]};
export function XiSyntheticInbox(){
  const [board,show]=useState(null),[pin,setPin]=useState(""),[notice,say]=useState(""),[busy,lock]=useState(false);
  const active=useRef(false),pending=useRef(false);
  useEffect(()=>{active.current=true;return()=>{active.current=false;};},[]);
  const run=(request,status)=>async e=>{
    if(!e.nativeEvent.isTrusted||pending.current)return;
    pending.current=true;lock(true);say("");
    try{
      const next=inspectInbox(await invoke("native_xi_synthetic_inbox",{request}));
      if(active.current){show(next);say(status);}
    }catch{
      if(active.current){show(null);say("XI inbox refused the request. Refresh or verify your saved pin; existing evidence was not reset.");}
    }finally{
      pending.current=false;
      if(active.current)lock(false);
    }
  };
  return <details>
    <summary>Permanent Inbox · synthetic only</summary>
    <p>Rehearse local correspondence with two invented messages. Review, archive and reopen only change this private inbox. Nothing is sent, acknowledged, or delivered to a model.</p>
    <fieldset disabled={busy}>
      <div className="xi-actions">
        <button type="button" onClick={run({kind:"read",expected_head:null},"Local inbox replayed.")}>Read permanent inbox</button>
        {board&&<button type="button" onClick={run({kind:"load_fixture",expected_head:board.head},"Synthetic fixture retained without duplication.")}>Load permanent fixture</button>}
      </div>
      <label>Saved XI inbox head <input value={pin} maxLength={64} onChange={e=>setPin(e.target.value)} autoComplete="off" spellCheck={false}/></label>
      <button type="button" disabled={!/^[a-f0-9]{64}$/i.test(pin)} onClick={run({kind:"read",expected_head:pin.toLowerCase()},"Inbox matches the saved head.")}>Verify saved inbox head</button>
      {board&&<>
        <p>{board.count} local events · Posting authority: none · Head <code>{board.head}</code></p>
        {!board.messages.length&&<p>Inbox empty. Load the pinned synthetic fixture to begin.</p>}
        {board.messages.map(({projection:m,stage})=>{
          const [kind,label]=actions[stage];
          return <article key={m.id} aria-label={"Synthetic inbox message "+m.id}>
            <h3>#{m.id} · {m.author_claim} · {stage}</h3>
            <p>{m.body}</p>
            <small>Source claim: synthetic fixture · <code>{m.source_digest}</code></small>
            <div><button type="button" onClick={run({kind,expected_head:board.head,id:m.id},"Local inbox updated.")}>{label}</button></div>
          </article>;
        })}
      </>}
    </fieldset>
    <p role="status">{notice}</p>
  </details>;
}
