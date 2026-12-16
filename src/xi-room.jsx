import React, {useRef, useState} from "react";
import {invoke} from "@tauri-apps/api/core";
import {nativeOffice} from "./native-planning.jsx";
import {inspectFixture, previewRoute, routes, transition} from "./xi-room.mjs";
import {XiAddressingRehearsal} from "./xi-addressing.jsx";
import {XiSyntheticInbox} from "./xi-inbox.jsx";
import "./xi-room.css";

export function XiRoomDesk({working=false}) {
  const [state,setState]=useState("idle"), [ledger,setLedger]=useState(null);
  const [selected,setSelected]=useState(1), [route,setRoute]=useState(routes[0]);
  const [receipt,setReceipt]=useState(null), [draft,setDraft]=useState(""), [notice,setNotice]=useState("");
  const generation=useRef(0);
  async function load() {
    if (!nativeOffice || state!=="idle") return;
    const token=++generation.current;
    try {
      const data=inspectFixture(await invoke("native_xi_synthetic_snapshot"));
      if(token!==generation.current)return;
      setLedger(data);setState(transition("idle","load"));setNotice("");
    } catch {if(token===generation.current)setNotice("Synthetic fixture unavailable or refused.");}
  }
  function stop(){
    generation.current++;setState("stopped");setLedger(null);setReceipt(null);setDraft("");setNotice("Preview stopped. No live connection exists.");
  }
  const ready=state==="ready";
  return <section className="xi-room" aria-label="Xi-Room Desk">
    <h2>Φ Xi-Room Desk</h2>
    <p><strong>Synthetic qualification only.</strong> No live ledger, credential, polling, POST, inference, memory promotion or export access.</p>
    <p role="status">Preview: {state} · Connection: offline · JoyVein369 policy preview: deny external actions</p>
    {!nativeOffice&&<p>Native desktop required to load the embedded fixture.</p>}
    {!import.meta.env.VITE_PUBLIC_PAGES&&nativeOffice&&(working?<XiSyntheticInbox/>:
      <p>Enable Working Office to open the private synthetic inbox.</p>)}
    {!import.meta.env.VITE_PUBLIC_PAGES&&nativeOffice&&working&&<XiAddressingRehearsal/>}
    <details>
      <summary>First Window · isolated native companion</summary>
      <p>First Window runs separately from this Office. The Office never receives private ledger rows, paths, credentials or snapshot handles. It cannot launch or control the reader.</p>
      <p>From the reviewed Xi Vessel Bridge checkout on WaveLab, run the synthetic qualification first:</p>
      <pre>powershell -NoProfile -File .\scripts\Start-XiFirstWindow.ps1 -Qualification</pre>
      <p>Run the same launcher without switches for the synthetic native window. Actual local ledger access requires separate authorization and a stopped Observer. No live polling is needed.</p>
    </details>
    <details>
      <summary>First Voice · synthetic response rehearsal</summary>
      <p>Launch the separate Xi Vessel Bridge companion from its reviewed checkout. Use invented text only. Independent synthetic governance; no production broker. Approval permits a local simulated receipt, never transmission.</p>
      <pre>powershell -NoProfile -File .\scripts\Start-XiFirstVoice.ps1</pre>
      <p>Office receives no draft content, credentials, private ledger access or posting authority.</p>
    </details>
    <details>
      <summary>First Transmission · offline single-message rehearsal</summary>
      <p>Separate bridge companion, fixed invented message only. Approval and simulation are separate; uncertain attempts cannot be retried. No live identity or posting authority.</p>
      <pre>powershell -NoProfile -File .\scripts\Start-XiFirstTransmission.ps1</pre>
    </details>
    <details>
      <summary>First Handshake · synthetic readiness</summary>
      <p>Offline fixture identity and receipt verification only. Live identity, server idempotency and posting authority remain unverified or disabled.</p>
      <pre>py -3 reference/python/xi_first_handshake.py</pre>
    </details>
    <details>
      <summary>First Passage · synthetic partner contract</summary>
      <p>Separate bridge rehearsal: single-use expiring approval, optional reply advisory, no automatic retry. Observer mode and live posting authority unchanged.</p>
      <pre>powershell -NoProfile -File .\scripts\Start-XiFirstPassage.ps1</pre>
    </details>
    <details>
      <summary>First Crossing · automated TLS qualification</summary>
      <p>Loopback-only synthetic HTTPS tests run in CI. Optional WaveLab check: double-click the reviewed bridge script below. No manual approval sequence, private ledger access, credentials, live endpoint, or posting authority. Office cannot dispatch.</p>
      <pre>scripts\Qualify-XiFirstCrossing.cmd</pre>
    </details>
    <details open>
      <summary>First Arrival · prepare one exact candidate</summary>
      <p>Native offline companion: seal message, reply ID and request ID, review the exact candidate, or stop permanently. The safe report contains no message or credential. Review does not grant live authority. CI handles qualification; no manual PowerShell sequence.</p>
      <pre>scripts\Start-XiFirstArrival.cmd</pre>
      <p>Open by double-clicking the script in the reviewed bridge checkout. Office cannot dispatch or read the candidate ledger. Live activation requires separate authorization and partner coordination.</p>
    </details>
    <div className="xi-actions">
      <button type="button" disabled={!nativeOffice||state!=="idle"} onClick={load}>Load synthetic ledger</button>
      <button type="button" disabled={!ready} onClick={()=>{setState(transition(state,"pause"));setReceipt(null);}}>Pause preview</button>
      <button type="button" disabled={state!=="paused"} onClick={()=>setState(transition(state,"resume"))}>Resume preview</button>
      <button type="button" disabled={state==="stopped"} onClick={stop}>Emergency stop preview</button>
    </div>
    {notice&&<p role="alert">{notice}</p>}
    {ledger&&<>
      <p>Fixture cursor: {ledger.cursor} · Messages: {ledger.messages.length} · Carry versions: {ledger.carry_versions.length} · Observations: {ledger.observations.length}</p>
      <div className="xi-columns">
        <section><h3>Conversation · untrusted fixture data</h3>
          {ledger.messages.map(m=><article key={m.id}><h4>{m.payload.author} · #{m.id}</h4><p>{m.payload.body}</p><small>Source: {m.payload.source} · synthetic</small>
          <button type="button" disabled={!ready} aria-pressed={selected===m.id} onClick={()=>{setSelected(m.id);setReceipt(null);setDraft("");}}>Select message {m.id}</button></article>)}
        </section>
        <section><h3>Carry context · separate ledger</h3>{ledger.carry_versions.map(c=><article key={c.digest}><p>{c.payload.content}</p><small>Versioned synthetic record</small></article>)}</section>
      </div>
      <h3>Governance and routing preview</h3>
      <label>Proposed destination <select disabled={!ready} value={route} onChange={e=>{setRoute(e.target.value);setReceipt(null);}}>{routes.map(r=><option key={r}>{r}</option>)}</select></label>
      <button type="button" disabled={!ready} onClick={()=>setReceipt(previewRoute(route,selected,state))}>Preview route only</button>
      {receipt&&<p role="status">{receipt.route}: message #{receipt.messageId} · external action denied; no dispatch.</p>}
      <h3>Private response draft · session-only</h3>
      <label>Draft for message {selected}<textarea maxLength={4096} disabled={!ready} value={draft} onChange={e=>setDraft(e.target.value)}/></label>
      <p>No send, copy-to-system, persistence or export action. Draft clears on stop or leaving the desk.</p>
    </>}
  </section>;
}
