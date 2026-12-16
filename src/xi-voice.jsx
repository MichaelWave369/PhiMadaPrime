import React,{useEffect,useRef,useState} from "react";
import fixture from "./fixtures/xi-addressing-v1.json?raw";
import {PLAN_KEY} from "./xi-formation.mjs";
import {VOICE_KEY,appendXiDraft,draftTarget,individualPlans,prepareXiDraft,readXiVoice} from "./xi-voice.mjs";

export function XiIndividualVoice(){
  const [data,show]=useState(null),[pin,select]=useState(""),[body,write]=useState("");
  const [preview,review]=useState(null),[notice,say]=useState(""),[busy,setBusy]=useState(false);
  const alive=useRef(false),working=useRef(false);
  useEffect(()=>{alive.current=true;return()=>{alive.current=false;};},[]);
  const run=action=>async e=>{
    if(!e.nativeEvent.isTrusted||working.current)return;
    working.current=true;setBusy(true);say("");
    try{await action();}catch(err){if(alive.current){review(null);say(String(err));}}
    finally{working.current=false;if(alive.current)setBusy(false);}
  };
  async function load(){
    const plansRaw=localStorage.getItem(PLAN_KEY),raw=localStorage.getItem(VOICE_KEY);
    const loaded=await readXiVoice(raw,plansRaw,fixture);
    if(alive.current){show({...loaded,raw,plansRaw});select("");write("");review(null);say("Local draft history verified.");}
  }
  async function prepare(){
    review(null);
    const draft=await prepareXiDraft({raw:data.raw,plansRaw:data.plansRaw,fixture,planPin:pin,body});
    if(alive.current)review(draft);
  }
  async function save(){
    if(!navigator.locks)throw Error("Exclusive local draft storage unavailable.");
    await navigator.locks.request(VOICE_KEY,async()=>{
      await appendXiDraft({store:localStorage,raw:data.raw,plansRaw:data.plansRaw,fixture,preview,active:()=>alive.current});
      if(alive.current){await load();if(alive.current)say("Synthetic draft saved locally. Nothing was sent.");}
    });
  }
  const formations=data?individualPlans(data.plans):[];
  return <details>
    <summary>Individual Voice · synthetic drafts</summary>
    <p>Write an operator draft for one slot in a sealed Individual formation. It is not that participant’s reply. Nothing runs or leaves this PC.</p>
    <fieldset disabled={busy}>
      <button type="button" onClick={run(load)}>Read individual drafts</button>
      {data&&!formations.length&&<p>Seal an Individual formation first. Other formation modes cannot be used here.</p>}
      {formations.length>0&&<>
        <label>Individual draft formation<select value={pin} onChange={e=>{select(e.target.value);review(null);write("");}}>
          <option value="">Choose a sealed Individual formation</option>
          {formations.map(({plan})=>{const {slot}=draftTarget(data.plans,plan.sha256);
            return <option key={plan.sha256} value={plan.sha256}>Row {plan.body.source.row} · {slot.id} · {slot.name} · {plan.sha256.slice(0,12)}</option>;
          })}
        </select></label>
        {pin&&<>
          <label>Synthetic draft text<textarea value={body} maxLength={4096} onChange={e=>{write(e.target.value);review(null);}}/></label>
          <button type="button" disabled={!body.trim()} onClick={run(prepare)}>Preview individual draft</button>
        </>}
        {preview&&<section aria-label="Exact draft preview">
          <p>Operator-authored · synthetic · revision {preview.record.revision} · no authority</p>
          <p>Historical slot {preview.record.slot_id} · source row {preview.record.source.row}</p>
          <code>{preview.record.formation_sha256}</code>
          <pre style={{whiteSpace:"pre-wrap",overflowWrap:"anywhere"}}>{preview.record.text}</pre>
          <button type="button" onClick={run(save)}>Save synthetic draft locally</button>
        </section>}
      </>}
    </fieldset>
    {data?.rows.length>0&&<ol aria-label="Verified individual draft history">{data.rows.map(x=><li key={x.sha256}>
      <details><summary>{x.record.slot_id} · revision {x.record.revision} · operator-authored synthetic draft</summary>
        <pre style={{whiteSpace:"pre-wrap",overflowWrap:"anywhere"}}>{x.record.text}</pre>
        <p>Source row {x.record.source.row} · no delivery</p>
        <code>{x.sha256}</code>
      </details>
    </li>)}</ol>}
    <p role="status">{notice}</p>
  </details>;
}
