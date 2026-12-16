import React,{useEffect,useRef,useState} from "react";
import {identity} from "./first-breath.mjs";
import {transcriptKey} from "./academy-transcript.mjs";
import {FORMATION_LIMIT} from "./academy-formation.mjs";
import {reviewContinuity} from "./academy-continuity.mjs";

const blank={file:null,pin:""};
async function read(file){
  if(!file||file.size>FORMATION_LIMIT)throw Error("Choose both formation files, each up to 16 KiB.");
  return new TextDecoder("utf-8",{fatal:true,ignoreBOM:true}).decode(await file.arrayBuffer());
}
function PinForm({label,value,set}){
  return <div>
    <label>{label} formation file<input type="file" accept=".phigenome,.json"
      onChange={e=>set({...value,file:e.target.files?.[0]??null})}/></label>
    <label>{label} formation digest<input value={value.pin} maxLength={64}
      onChange={e=>set({...value,pin:e.target.value})}/></label>
  </div>;
}
function Results({label,value}){
  const e=value.evidence;
  return <div>
    <strong>{label} · {value.model.name}</strong>
    <code>{value.model.digest}</code>
    <p>{e.baselineExact} exact baseline · {e.guidedExact} exact with guidance · {e.mismatch} mismatch · {e.other} incomplete or unconfirmed · {e.withdrawn} withdrawn</p>
    <p>{e.activeMilestones} retained human milestones for that model and curriculum. {e.incompatibleCurriculum} other curricula and {e.sameDigestOtherTag} other tags excluded.</p>
    <p>{e.priorSnapshot} matching attempts in prior snapshot · {e.addedSinceSnapshot} later additions</p>
  </div>;
}
export function AcademyContinuity({desk,worker}){
  const [before,setBefore]=useState(blank),[after,setAfter]=useState(blank),[preview,setPreview]=useState(null);
  const [notice,say]=useState(""),[busy,setBusy]=useState(false);
  const active=useRef(false),pending=useRef(false),scope=useRef(worker);
  scope.current=worker;
  useEffect(()=>{active.current=true;return()=>{active.current=false;};},[]);
  const action=fn=>async e=>{
    if(!e.nativeEvent.isTrusted||pending.current)return;
    pending.current=true;setBusy(true);say("");
    try{await fn();}catch(err){if(active.current)say(String(err));}
    finally{pending.current=false;if(active.current)setBusy(false);}
  };
  function replace(set){return next=>{set(next);setPreview(null);say("");};}
  async function review(){
    setPreview(null);
    const storeKey=transcriptKey(desk),transcriptRaw=localStorage.getItem(storeKey);
    const [beforeRaw,afterRaw,profile]=await Promise.all([read(before.file),read(after.file),identity(desk,worker)]);
    const raw=await reviewContinuity({beforeRaw,afterRaw,beforePin:before.pin.trim().toLowerCase(),
      afterPin:after.pin.trim().toLowerCase(),transcriptRaw});
    const receipt=JSON.parse(raw);
    if(receipt.body.desk!==desk||receipt.body.profile!==profile||scope.current!==worker)
      throw Error("Review belongs to a different desk or profile.");
    if(localStorage.getItem(storeKey)!==transcriptRaw)throw Error("Transcript changed. Review again.");
    if(active.current){setPreview({receipt,raw,transcriptRaw,worker});say("Educational history verified. No credit transferred.");}
  }
  function download(){
    if(scope.current!==preview.worker||localStorage.getItem(transcriptKey(desk))!==preview.transcriptRaw)
      throw Error("Desk profile or transcript changed. Review again.");
    const url=URL.createObjectURL(new Blob([preview.raw],{type:"application/json"}));
    const a=document.createElement("a");a.href=url;a.download="desk-"+desk+".phicontinuity";a.click();
    setTimeout(()=>URL.revokeObjectURL(url),1000);
    say("Private continuity download requested · "+preview.receipt.sha256);
  }
  return <details className="academy-results">
    <summary>Model replacement · educational continuity</summary>
    <p>Compare two pinned formations against the same retained educational history. This does not replace a model, move qualifications or change the transcript.</p>
    <fieldset disabled={busy}>
      <PinForm label="Prior" value={before} set={replace(setBefore)}/>
      <PinForm label="Replacement" value={after} set={replace(setAfter)}/>
      <button disabled={!before.file||!after.file||before.pin.length!==64||after.pin.length!==64}
        onClick={action(review)}>Review replacement continuity</button>
      {preview&&<section>
        <p>{preview.receipt.body.continuity.prefixEvents} prior transcript records verified in the retained chain.</p>
        <Results label="Historical model" value={preview.receipt.body.before}/>
        <Results label="Replacement model" value={preview.receipt.body.replacement}/>
        {preview.receipt.body.changes.curriculum&&<p>Curriculum changed. Counts use each formation’s own exact curriculum.</p>}
        {preview.receipt.body.changes.orderedGenome&&<p>Genome configuration changed. These counts do not validate that configuration.</p>}
        <p>Counts describe exact retained exercises only. No qualification or staffing credit moves with this record.</p>
        <button onClick={action(download)}>Download private continuity record</button>
      </section>}
    </fieldset>
    <p role="status">{notice}</p>
  </details>;
}
