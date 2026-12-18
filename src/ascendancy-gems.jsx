import React,{useState} from "react";
import {ACTIVE_GEMS,SUPPORT_GEMS,previewGems} from "./ascendancy-gems.mjs";

export function GemWorkbench(){
  const [active,setActive]=useState("simulation-plan");
  const [supports,setSupports]=useState([]),[budget,setBudget]=useState(4);
  const [result,show]=useState(null),[message,notice]=useState("");
  const clear=()=>{show(null);notice("");};
  function preview(e){
    if(!e.nativeEvent.isTrusted)return;
    clear();
    try{show(previewGems(active,supports,budget));}
    catch(error){notice(error.message);}
  }
  return <details>
    <summary>Gem Workbench · preview only</summary>
    <p>Compose one active gem and up to three supports. Nothing is equipped, saved, or run.</p>
    <label>Active gem<select value={active} onChange={e=>{setActive(e.target.value);setSupports([]);clear();}}>
      {ACTIVE_GEMS.map(g=><option key={g.id} value={g.id}>{g.name}</option>)}
    </select></label>
    <fieldset><legend>Support gems</legend>
    {SUPPORT_GEMS.map(g=>{
      const enabled=g.accepts.includes(active);
      return <div key={g.id} className="ascendancy-gem-choice"><input type="checkbox" id={"gem-"+g.id} checked={supports.includes(g.id)} disabled={!enabled}
        onChange={e=>{setSupports(e.target.checked?[...supports,g.id]:supports.filter(x=>x!==g.id));clear();}}/>
        <label htmlFor={"gem-"+g.id}>{g.name}{!enabled?" (incompatible)":""}</label></div>;
    })}
    </fieldset>
    <label>Preview stage budget<select value={budget} onChange={e=>{setBudget(Number(e.target.value));clear();}}>
      {[1,2,3,4].map(n=><option key={n}>{n}</option>)}
    </select></label>
    <button type="button" onClick={preview}>Preview gem chain</button>
    {message&&<p role="status">{message}</p>}
    {result&&<section aria-label="Gem chain preview">
      <p>Preview only · {result.stages.length}/{result.stepLimit} stages · Runtime resources unknown · No authority</p>
      <ol>{result.stages.map(g=><li key={g.id}><strong>{g.name}</strong> <code>{g.input}</code> → <code>{g.output}</code>
        <br/>{g.permission}{g.dependencies.length?" · Requires "+g.dependencies.join(", "):""}</li>)}</ol>
    </section>}
  </details>;
}
