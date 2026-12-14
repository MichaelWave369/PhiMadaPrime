import React,{useState} from "react";
import {invoke} from "@tauri-apps/api/core";
import {rankModels} from "./model-routing.mjs";

const pref=role=>"phimada.shift.model.v1."+role;
const gib=n=>(n/2**30).toFixed(2);
export function Routing({models,choice,choose,roles,ram,vram,resumeDigest,busy,lock,active,stop,job,say}){
  const [snapshot,set]=useState(null),[confirm,ask]=useState(null);
  const [prefs,update]=useState(()=>{
    try{return new Map(roles.map(role=>[role,localStorage.getItem(pref(role))]));}
    catch{return new Map();}
  });
  const selected=models[choice];
  const params=m=>({model:m.name,digest:m.digest,budget:{modelBytes:m.bytes,ramGib:ram,vramGib:vram}});
  const click=fn=>e=>{if(e.nativeEvent.isTrusted&&!active.current&&!busy)fn();};
  function remember(role,digest){
    try{
      if(digest)localStorage.setItem(pref(role),digest);
      else localStorage.removeItem(pref(role));
      update(new Map(prefs).set(role,digest));
      say("Updated local preference for "+role+".");
    }catch{say("Could not save this preference.");}
  }
  async function request(action){
    active.current=true;lock(true);ask(null);set(null);
    try{
      const p=params(selected??models[0]);
      if(action==="compare"){
        const sample=await invoke("native_shift_resources",p);
        const live=await invoke("native_residents").catch(()=>null);
        rankModels(models,live,sample,ram,vram,roles,prefs,resumeDigest);
        set({sample,live});
        say("Estimates only. Review shift rechecks the chosen model.");
      }else{
        const load=action==="load";
        if(load){
          const sample=await invoke("native_shift_resources",p);
          if(sample?.hold!==null)throw Error(sample?.hold||"Capacity unavailable.");
        }
        if(stop.current)return;
        const result=await job.run("native_residency",{model:p.model,digest:p.digest,load});
        say("Ollama acknowledged "+result.reported+". Compare again for current residency.");
      }
    }catch(err){say(String(err));}
    finally{active.current=false;lock(false);}
  }
  const rows=snapshot&&rankModels(models,snapshot.live,snapshot.sample,ram,vram,roles,prefs,resumeDigest);
  return <details className="shift-budget routing">
    <summary>Shared model planner</summary>
    <p>One fingerprint per shift. Each brief starts a fresh session. Preferences rank compatible models first, followed by resident contexts of at least 8,192 tokens and smaller files.</p>
    {[...new Set(roles)].map(role=>{
      const digest=prefs.get(role);
      return <p key={role}><strong>{role}</strong> · {digest?(models.find(m=>m.digest===digest)?.name??"Saved fingerprint unavailable"):"No preference"}{" "}
        {selected&&<button disabled={busy} onClick={click(()=>remember(role,selected.digest))}>Prefer {selected.name} for {role}</button>}
        {digest&&<button disabled={busy} onClick={click(()=>remember(role,null))}>Forget {role}</button>}</p>;
    })}
    <button disabled={busy} onClick={click(()=>request("compare"))}>Compare installed models</button>
    {rows&&<><p>Last sample · {gib(snapshot.sample.available)} GiB RAM available · {snapshot.sample.gpu?gib(snapshot.sample.gpu[0])+" GiB VRAM free":"VRAM unknown"}</p>
      {rows.map(({m,index,hold,running,votes,warm,required},i)=><div className="route-row" key={index}>
        <strong>{!i&&!hold?"Suggested · ":""}{m.name}</strong> · {votes} matching briefs · {gib(required)} GiB RAM estimate
        <small>{running?gib(running.size_vram)+" GiB in VRAM · "+(warm?"context fits":"context fit unconfirmed"):snapshot.live?"No confirmed match":"Residency unavailable"} · {hold||"Within estimate"}</small>
        <button disabled={busy||!!hold||String(index)===choice} onClick={click(()=>choose(String(index)))}>Choose {m.name}</button>
      </div>)}</>}
    {selected&&<><p>Manual controls affect other local clients. CPU preload uses 4,096 context for two minutes. Ollama may reload for an automatic 8,192 shift.</p>
      <button disabled={busy} onClick={click(()=>ask("load"))}>CPU preload</button>{" "}
      <button disabled={busy} onClick={click(()=>ask("unload"))}>Unload model</button>
      {confirm&&<div><code>{selected.digest}</code>
        <button disabled={busy} onClick={click(()=>request(confirm))}>Confirm {confirm} {selected.name}</button>{" "}
        <button disabled={busy} onClick={click(()=>ask(null))}>Cancel change</button></div>}</>}
  </details>;
}
