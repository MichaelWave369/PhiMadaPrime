import React,{useEffect,useRef,useState} from "react";
import {buildEvolution,reviewDispositions} from "./academy-evolution.mjs";

const fields=[["hypothesis","Architecture hypothesis"],["acceptance","Future acceptance criteria"],
  ["stop","Stop and rollback condition"],["reason","Review disposition reason"]];
export function AcademyEvolution({activation,checkSources}){
  const [spec,edit]=useState({axis:"model",control:"",disposition:"",hypothesis:"",acceptance:"",stop:"",reason:""});
  const [preview,show]=useState(null),[notice,say]=useState(""),[busy,lock]=useState(false);
  const pending=useRef(false),active=useRef(false);
  useEffect(()=>{active.current=true;return()=>{active.current=false;};},[]);
  function change(k,v){edit(s=>({...s,[k]:v}));show(null);say("");}
  const run=fn=>async e=>{
    if(!e.nativeEvent.isTrusted||pending.current)return;
    pending.current=true;lock(true);say("");
    try{await fn();}catch(err){if(active.current){show(null);say(String(err));}}
    finally{pending.current=false;if(active.current)lock(false);}
  };
  async function prepare(){
    show(null);
    const sources=await checkSources(),raw=await buildEvolution(sources,spec);
    if(!sources.current())throw Error("Desk or transcript changed. Review again.");
    if(active.current)show({raw,record:JSON.parse(raw)});
  }
  async function download(){
    // Build once more from freshly checked source bytes and observed tag pins.
    const sources=await checkSources(),raw=await buildEvolution(sources,spec);
    if(!active.current)return;
    if(!sources.current()||raw!==preview.raw)throw Error("Evidence or review changed. Preview again.");
    const url=URL.createObjectURL(new Blob([raw],{type:"application/json"}));
    const a=document.createElement("a");a.href=url;a.download="desk-"+activation.body.desk+".architecture-review.json";a.click();
    setTimeout(()=>URL.revokeObjectURL(url),1000);say("Private architecture review download requested.");
  }
  return <details>
    <summary>Governed architectural evolution · proposal only</summary>
    <p>Plan a comparison without changing a desk. Test either a different model with the same modules, or different ordered modules with the same model. A review disposition is not execution approval.</p>
    {activation.body.decision==="candidate_pins_unconfirmed"?<p>Confirm both formation and model pins first.</p>:
    <fieldset disabled={busy}>
      <label>Architecture control<select value={spec.control} onChange={e=>change("control",e.target.value)}>
        <option value="">Choose a control formation</option>
        {activation.body.candidates.map(c=><option value={c.formationSha256} key={c.formationSha256}>
          {c.model.name} · {c.model.digest.slice(0,12)}</option>)}
      </select></label>
      <label>One change axis<select value={spec.axis} onChange={e=>change("axis",e.target.value)}>
        <option value="model">Model only</option><option value="modules">Ordered modules only</option>
      </select></label>
      {fields.map(([k,label])=><label key={k}>{label}<input value={spec[k]} maxLength={768}
        onChange={e=>change(k,e.target.value)}/></label>)}
      <label>Architecture disposition<select value={spec.disposition} onChange={e=>change("disposition",e.target.value)}>
        <option value="">Choose a disposition</option>
        {Object.entries(reviewDispositions).map(([value,label])=><option key={value} value={value}>{label}</option>)}
      </select></label>
      <button onClick={run(prepare)}>Preview architecture review</button>
      {preview&&<section className="academy-results">
        <h4>Architecture proposal · not applied</h4>
        {["control","candidate"].map(k=>{
          const p=preview.record.body.proposal[k];
          return <div key={k}><strong>{k==="control"?"Control":"Proposed"}</strong>
            <p>{p.model.name} · {p.model.digest.slice(0,12)} · {p.orderedModules.map(m=>m.id).join(" → ")||"No modules"}</p></div>;
        })}
        <p>{reviewDispositions[preview.record.body.disposition.kind]}. No authority granted.</p>
        <p>SHA-256 <code>{preview.record.sha256}</code></p>
        <button onClick={run(download)}>Download private architecture review</button>
      </section>}
    </fieldset>}
    <p role="status">{notice}</p>
  </details>;
}
