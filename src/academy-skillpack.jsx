import React,{useEffect,useRef,useState} from "react";
import {exportSkillPack,inspectSkillPack,SKILLPACK_LIMIT} from "./academy-skillpack.mjs";

export function AcademySkillPack({plan,loadDraft}){
  const [file,setFile]=useState(null),[digest,setDigest]=useState(""),[review,setReview]=useState(null);
  const [notice,say]=useState(""),[busy,setBusy]=useState(false);
  const active=useRef(true),pending=useRef(false);
  useEffect(()=>{active.current=true;return()=>{active.current=false;};},[]);
  const run=fn=>async e=>{
    if(!e.nativeEvent.isTrusted||pending.current)return;
    pending.current=true;setBusy(true);say("");
    try{await fn();}
    catch(err){if(active.current)say(String(err));}
    finally{pending.current=false;if(active.current)setBusy(false);}
  };
  async function download(){
    const raw=await exportSkillPack(plan);
    if(!active.current)return;
    const packet=JSON.parse(raw),url=URL.createObjectURL(new Blob([raw],{type:"application/json"}));
    const link=document.createElement("a");
    link.href=url;link.download=packet.body.id+".phiskillpack";link.click();
    setTimeout(()=>URL.revokeObjectURL(url),1000);
    say("Download requested · "+packet.sha256);
  }
  async function inspect(){
    setReview(null);
    if(!file||file.size>SKILLPACK_LIMIT)throw Error("Choose a SkillPack up to 32 KiB.");
    const expected=digest.trim().toLowerCase();
    if(expected&&!/^[0-9a-f]{64}$/.test(expected))throw Error("Expected digest must be 64 hexadecimal characters.");
    const raw=new TextDecoder("utf-8",{fatal:true,ignoreBOM:true}).decode(await file.arrayBuffer());
    const packet=await inspectSkillPack(raw,expected||null);
    if(active.current){setReview(packet);say("Known curriculum verified. No study plan saved.");}
  }
  return <details className="academy-results">
    <summary>ΦSkillPacks · portable curricula</summary>
    <p>Share built-in lesson instructions and public practice fixtures only. Your desk, models, results and transcript stay here.</p>
    <fieldset disabled={busy}>
      <button onClick={run(download)}>Download current curriculum</button>
      <label>Choose a SkillPack
        <input type="file" accept=".phiskillpack,.json" onChange={e=>{setFile(e.target.files?.[0]??null);setReview(null);say("");}}/>
      </label>
      <label>Expected SkillPack digest (optional)
        <input value={digest} maxLength={64} onChange={e=>{setDigest(e.target.value);setReview(null);say("");}}/>
      </label>
      <button disabled={!file} onClick={run(inspect)}>Inspect SkillPack</button>
      {review&&<section>
        <p>{review.body.stageName} · {review.body.courseIds.join(" + ")} · {review.body.fixtures.length} public sets</p>
        <p>Curriculum {review.body.curriculum} · unsigned · no credit or execution authority.</p>
        <code>{review.sha256}</code>
        <details><summary>Review lesson and prerequisites</summary>
          <pre>{review.body.instructions}</pre><p>{review.body.prerequisites.practice}</p>
        </details>
        <button onClick={run(()=>{
          if(!review)return;
          loadDraft(review.body.config);setReview(null);setFile(null);
          say("Loaded as an unsaved draft. Use Save study plan to keep it.");
        })}>Use as unsaved study plan</button>
        <button onClick={()=>{setReview(null);say("Inspection discarded.");}}>Discard SkillPack inspection</button>
      </section>}
    </fieldset>
    <p role="status">{notice}</p>
  </details>;
}
