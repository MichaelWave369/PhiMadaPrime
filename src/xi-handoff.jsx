import React,{useEffect,useRef,useState} from "react";
import fixture from "./fixtures/xi-addressing-v1.json?raw";
import {PLAN_KEY,modes} from "./xi-formation.mjs";
import {COLLECTIVE_KEY} from "./xi-collective.mjs";
import {HANDOFF_KEY,appendXiHandoff,eligibleHandoffPlans,previewXiHandoff,readXiHandoffs} from "./xi-handoff.mjs";

const wrap={whiteSpace:"pre-wrap",overflowWrap:"anywhere"};
export function XiReplyHandoff(){
  const [data,show]=useState(null),[pin,select]=useState(""),[preview,review]=useState(null),[confirm,check]=useState(false);
  const [notice,say]=useState(""),[busy,lock]=useState(false);
  const alive=useRef(false),pending=useRef(false),epoch=useRef(0);
  useEffect(()=>{
    alive.current=true;
    const stale=e=>{if(e.key===null||[PLAN_KEY,COLLECTIVE_KEY,HANDOFF_KEY].includes(e.key)){
      epoch.current++;show(null);select("");review(null);check(false);say("Local history changed. Read again.");
    }};
    window.addEventListener("storage",stale);
    return ()=>{alive.current=false;epoch.current++;window.removeEventListener("storage",stale);};
  },[]);
  const run=fn=>async e=>{
    if(!e.nativeEvent.isTrusted||pending.current)return;
    const version=++epoch.current,active=()=>alive.current&&epoch.current===version;
    pending.current=true;lock(true);say("");
    try{await fn(active);}catch(err){if(active()){review(null);check(false);say(String(err));}}
    finally{pending.current=false;if(alive.current)lock(false);}
  };
  async function read(active,retained=false){
    if(!retained){show(null);select("");}
    review(null);check(false);
    const raw=localStorage.getItem(HANDOFF_KEY),collectiveRaw=localStorage.getItem(COLLECTIVE_KEY),
      plansRaw=localStorage.getItem(PLAN_KEY);
    const loaded=await readXiHandoffs({raw,collectiveRaw,plansRaw,fixture});
    if(active()&&localStorage.getItem(HANDOFF_KEY)===raw&&localStorage.getItem(COLLECTIVE_KEY)===collectiveRaw&&
      localStorage.getItem(PLAN_KEY)===plansRaw){
      show({...loaded,raw,collectiveRaw,plansRaw});
      say(retained?"Offline review saved. No bridge action occurred.":"Offline reply evidence verified.");
    }else if(active())throw Error("Local history changed. Read again.");
  }
  async function prepare(active){
    review(null);check(false);
    const packet=await previewXiHandoff({collectiveRaw:data.collectiveRaw,plansRaw:data.plansRaw,fixture,formationPin:pin});
    if(active()&&localStorage.getItem(PLAN_KEY)===data.plansRaw&&localStorage.getItem(COLLECTIVE_KEY)===data.collectiveRaw&&
      localStorage.getItem(HANDOFF_KEY)===data.raw)review(packet);
    else if(active())throw Error("Local history changed. Read again.");
  }
  async function save(active){
    if(!confirm||!navigator.locks)throw Error("Exact offline confirmation and a local storage lock are required.");
    await navigator.locks.request(HANDOFF_KEY,async()=>{
      await appendXiHandoff({store:localStorage,raw:data.raw,collectiveRaw:data.collectiveRaw,
        plansRaw:data.plansRaw,fixture,preview,active});
      if(active())await read(active,true);
    });
  }
  const plans=data?eligibleHandoffPlans(data.evidence):[];
  return <details>
    <summary>First Approved Reply · offline rehearsal</summary>
    <p>Retain an exact XI05 candidate for offline review only. The destination is a synthetic fixture, not a live address. No approval to send, file export or bridge call is available.</p>
    <fieldset disabled={busy}>
      <button type="button" onClick={run(read)}>Read offline reply evidence</button>
      {data&&!plans.length&&<p>No current XI05 candidate retained for local review.</p>}
      {plans.length>0&&<label>Offline reply formation<select value={pin} onChange={e=>{
        select(e.target.value);review(null);check(false);say("");
      }}>
        <option value="">Choose a reviewed synthetic formation</option>
        {plans.map(({plan:p})=><option key={p.sha256} value={p.sha256}>{modes[p.body.mode]} · row {p.body.source.row} · {p.sha256.slice(0,12)}</option>)}
      </select></label>}
      {plans.length>0&&<button type="button" disabled={!pin} onClick={run(prepare)}>Preview exact offline packet</button>}
      {preview&&<section aria-label="Exact offline reply packet">
        <p>Operator-authored · {preview.body.binding.coverage==="partial"?"partial coverage":"operator notes in all slots"} · {preview.body.binding.dissent_sha256.length} dissent references</p>
        {preview.body.binding.missing_slots.length>0&&<p>Missing slots: {preview.body.binding.missing_slots.join(", ")}</p>}
        <p>Synthetic reply target {preview.body.shape_only.reply_to} · no live authority</p>
        <pre style={wrap}>{preview.body.shape_only.text}</pre>
        <details><summary>Canonical packet and evidence pins</summary><code style={wrap}>{JSON.stringify(preview)}</code></details>
        <label><input type="checkbox" checked={confirm} onChange={e=>check(e.target.checked)}/> Retain this exact packet for offline review only</label>
        <button type="button" disabled={!confirm} onClick={run(save)}>Retain offline reply</button>
      </section>}
    </fieldset>
    {data?.rows.length>0&&<ol aria-label="Verified offline handoff receipts">{data.rows.map(r=>{
      const current=plans.some(({plan:p})=>p.sha256===r.packet.body.binding.formation_sha256)&&
        data.evidence.rows.findLast(x=>x.record.kind==="review"&&x.record.formation_sha256===r.packet.body.binding.formation_sha256)?.sha256===r.packet.body.binding.review_sha256;
      return <li key={r.sha256}><details>
        <summary>{current?"Current candidate":"Historical only"} · offline review · authority none</summary>
        <p>Receipt <code style={wrap}>{r.sha256}</code></p>
        <p>Packet <code style={wrap}>{JSON.stringify(r.packet)}</code></p>
      </details></li>;
    })}</ol>}
    <p role="status">{notice}</p>
  </details>;
}
