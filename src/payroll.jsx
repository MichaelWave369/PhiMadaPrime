import React,{useEffect,useRef,useState} from "react";
import {invoke} from "@tauri-apps/api/core";
import {DeskPortrait} from "./valley-desk.jsx";
import {jobs} from "./mission.mjs";
import {ledgerKey,replay,propose,recordDecision,inspect,money,rewards,candidates} from "./payroll.mjs";
import "./payroll.css";

const read=()=>invoke("native_desk_inbox",{request:null});
const recover=jobId=>invoke("dream_recover",{jobId});
function load(){
  try{
    const raw=localStorage.getItem(ledgerKey);
    return {raw,...replay(raw)};
  }catch{return {error:"Payroll unavailable. Preserve this profile and check the local ledger."};}
}
export function WalletLink({desk,open}){
  const [book]=useState(load);
  return <button type="button" className="anc-link" onClick={open}>◉ ANC wallet · {book.error?"Unavailable":money(book.accounts[desk-1].available)} · simulated</button>;
}
const initial={activity:"Assignment",quality:"",coherence:"",decision:""};
export function Payroll({profiles,inbox,close}){
  const [book,setBook]=useState(load),[desk,choose]=useState(inbox.panel.desk||1);
  const [evidence,show]=useState(null),[input,set]=useState(initial),[plan,preview]=useState(null);
  const [message,say]=useState(""),[busy,lock]=useState(false);
  const active=useRef(true),panel=useRef(null),confirmation=useRef(null);
  useEffect(()=>{
    active.current=true;
    function change(e){if(!e.key||e.key===ledgerKey){setBook(load());show(null);preview(null);say("Ledger changed. Inspect again.");}}
    window.addEventListener("storage",change);
    return ()=>{active.current=false;window.removeEventListener("storage",change);};
  },[]);
  useEffect(()=>{if(plan)confirmation.current?.focus();},[plan]);
  function reset(){show(null);preview(null);set(initial);say("");}
  const run=action=>async e=>{
    if(!e.nativeEvent.isTrusted||busy)return;
    lock(true);say("");
    try{await action();}catch(err){preview(null);say(String(err));}
    finally{lock(false);}
  };
  const back=<button disabled={busy} onClick={close}>Back to tasks</button>;
  if(book.error)return <section className="mission">{back}<p role="alert">{book.error}</p></section>;
  const wallet=book.accounts[desk-1],proof=evidence?.proof;
  function update(key,value){preview(null);say("");set({...input,[key]:value});}
  function prepare(){
    const passed=input.decision==="pass";
    if(!input.decision||passed&&(!input.quality||!input.coherence))throw Error("Complete the verification fields.");
    preview(propose(book.raw,proof,{activity:input.activity,quality:passed?Number(input.quality):0,
      coherence:passed?Number(input.coherence):0,passed}));
  }
  async function approve(){
    await navigator.locks.request(ledgerKey,()=>recordDecision(plan,{store:localStorage,read,recover,active:()=>active.current}));
    reset();setBook(load());panel.current.scrollTop=0;
    say(plan.row.passed?"Posted "+money(plan.row.amount)+" to desk "+desk+".":"Declined. Zero credits issued.");
  }
  const options=candidates(inbox.tasks).filter(t=>!book.rows.some(r=>r.review===t.id));
  return <section ref={panel} className="mission anc" aria-label="First Paycheck">
    <div className="anc-top">{back}<small>LOCAL SIMULATION · NO TRANSFERS OR CASH VALUE</small></div>
    <div className="anc-sign">
      <strong aria-hidden="true">Φ</strong><div><small>ANCHOR · OFFICE PAYROLL</small><h2>First Paycheck</h2></div>
      <div><small>OFFICE TREASURY</small><b>{money(book.remaining)}</b></div>
    </div>
    <div className="anc-wallet">
      <DeskPortrait index={desk-1} pose="Working"/>
      <div><select aria-label="Agent account" disabled={busy} value={desk}
        onChange={e=>{reset();choose(Number(e.target.value));}}>
        {profiles.map((p,i)=><option key={i} value={i+1}>{i+1} · {p.name} · {jobs[i][0]}</option>)}
      </select>
      <div className="anc-grid">{[["Available",wallet.available],["Education",wallet.education],
        ["Compute",wallet.compute],["Lifetime",wallet.lifetime]].map(([label,n])=>
        <div key={label}>{label}<b>{money(n)}</b></div>)}</div>
      {wallet.verified} verified · {wallet.history.length?Math.round(100*wallet.verified/wallet.history.length)+"% of decisions approved":"No decisions yet"}
      </div>
    </div>
    <details><summary>Pay history · {wallet.history.length}</summary>
      {wallet.history.length===0&&<p>No credits or decisions recorded for this desk.</p>}
      {wallet.history.slice().reverse().map(r=><details key={r.task}><summary>{new Date(r.at).toLocaleString()} · {r.activity} · {r.passed?"+":"Declined · "}{money(r.amount)}</summary>
        <pre>{JSON.stringify(r,null,2)}</pre></details>)}
    </details>
    <h3>Review contributions</h3>
    <p>Link a completed assignment reply, hand an excerpt to another desk using a different model, then link its fresh review reply. Keep both tasks open. You decide whether the evidence passes.</p>
    {options.map(t=><button key={t.id} disabled={busy} onClick={run(async()=>{
      reset();
      const result=await inspect(await read(),t.id,recover);
      choose(result.proof.desk);show(result);
    })}>Inspect {t.brief.split("\n")[0]} · {t.id.slice(0,8)}</button>)}
    {!options.length&&<small>No pending peer replies. </small>}
    <button disabled={busy} onClick={run(async()=>{reset();setBook(load());await inbox.reload();})}>Refresh payroll</button>
    {proof&&<fieldset disabled={busy}>
      <legend>Pay desk {desk} · Reviewer desk {proof.peer}</legend>
      <p>Untrusted local text. Verify the whole result and resolve any objections before approval.</p>
      {[["Assignment",evidence.brief],["Work",evidence.answer],["Passage reviewed",evidence.quote],
        ["Review question",evidence.question],["Independent reply",evidence.critique]].map(([label,text])=>
        <div key={label}>{label}<pre>{text}</pre></div>)}
      <details><summary>Receipt and model fingerprints</summary><pre>{JSON.stringify(proof,null,2)}</pre></details>
      <div className="anc-grid">
        <label>Activity<select value={input.activity} onChange={e=>update("activity",e.target.value)}>
          {Object.entries(rewards).map(([name,n])=><option key={name} value={name}>{name} · {n} ANC</option>)}</select></label>
        <label>Human verification<select value={input.decision} onChange={e=>update("decision",e.target.value)}>
          <option value="">Choose…</option><option value="pass">Pass</option><option value="fail">Decline</option></select></label>
        {input.decision==="pass"&&["quality","coherence"].map(k=><label key={k}>{k==="quality"?"Quality %":"Mission coherence %"}
          <input type="number" min="1" max="100" value={input[k]} onChange={e=>update(k,e.target.value)}/></label>)}
      </div>
      <button onClick={run(prepare)}>Preview decision</button>
      {plan&&<div className="anc-confirm" tabIndex={-1} ref={confirmation}>
        <b>Desk {desk} · {plan.row.activity} · {money(plan.row.amount)}</b>
        <p>{rewards[input.activity]} ANC × {plan.row.quality}% quality × {Number(plan.row.passed)} verification × {plan.row.coherence}% coherence</p>
        <p>20% for education, 10% for compute, remainder available. Final decision for this work, including declines. No capabilities change.</p>
        <button className="gold" onClick={run(approve)}>{plan.row.passed?"Approve simulated paycheck":"Confirm decline"}</button>
        <button onClick={()=>preview(null)}>Discard</button>
      </div>}
    </fieldset>}
    <p role="status">{message}</p>
  </section>;
}
