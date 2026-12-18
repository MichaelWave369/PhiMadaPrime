import React,{useRef,useState} from "react";
import {CRAFT_LIMIT,CRAFT_SPECIALISTS,craftRecipe,inspectCraft} from "./ascendancy-crafting.mjs";

export function CraftingFoundry(){
  const [source,choose]=useState("scientist"),[file,pick]=useState(null),[report,show]=useState(null);
  const [status,say]=useState(""),[busy,wait]=useState(false);
  const pending=useRef(false);
  const review=fn=>async e=>{
    if(!e.nativeEvent.isTrusted||pending.current)return;
    pending.current=true;wait(true);show(null);say("");
    try{show(await fn());}
    catch(err){say(err instanceof Error?err.message:"Recipe unavailable.");}
    finally{pending.current=false;wait(false);}
  };
  const verify=async()=>{
    if(!file||file.size>CRAFT_LIMIT)throw Error("Choose a recipe no larger than 16 KiB.");
    const raw=new TextDecoder("utf-8",{fatal:true,ignoreBOM:true}).decode(await file.arrayBuffer());
    return inspectCraft(raw);
  };
  function download(e){
    if(!e.nativeEvent.isTrusted||!report||pending.current)return;
    const url=URL.createObjectURL(new Blob([report.raw],{type:"application/json"}));
    const a=document.createElement("a");
    a.href=url;a.download="phi-recipe-"+report.receipt.slice(0,16)+".json";a.click();
    setTimeout(()=>URL.revokeObjectURL(url),1000);
    say("Recipe download requested. Nothing was equipped or run.");
  }
  return <details>
    <summary>Crafting Foundry</summary>
    <p>Build a new, untested review recipe from a pinned PhiBot contract. The artifact-to-review handoff is a manual boundary, not an implemented adapter. No model, live artifact, role, or permissions are changed.</p>
    <fieldset disabled={busy}>
      <legend>Inert recipe</legend>
      <label>PhiBot reference specialist<select value={source} onChange={e=>{choose(e.target.value);show(null);say("");}}>
        {CRAFT_SPECIALISTS.map(id=><option key={id}>{id}</option>)}
      </select></label>
      <button type="button" onClick={review(()=>craftRecipe(source))}>Preview crafted recipe</button>
      <label>Choose crafted recipe<input type="file" accept=".json" onChange={e=>{pick(e.target.files?.[0]??null);show(null);say("");}}/></label>
      <button type="button" disabled={!file} onClick={review(verify)}>Verify recipe file</button>
    </fieldset>
    {report&&<section aria-label="Untested crafted recipe">
      <p>{report.body.source.specialist} · Untested · No execution authority</p>
      <p>Expected PhiBot artifact: <code>{report.body.source.artifactSchema}</code> · source <code>{report.body.source.commit}</code></p>
      <p>Manual review brief (<code>{report.body.handoff.to}</code>) still required. No converter runs here.</p>
      <ol>{report.body.composition.stages.map(s=><li key={s.id}>{s.name}</li>)}</ol>
      <p>Unsigned recipe receipt <code>{report.receipt}</code></p>
      <button type="button" onClick={download}>Download crafted recipe</button>
    </section>}
    {status&&<p role="status">{status}</p>}
  </details>;
}
