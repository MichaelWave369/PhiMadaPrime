import React,{useRef,useState} from "react";
import {inspectCurriculum,inspectEnrollment} from "./ascendancy-education.mjs";
import {HOGPHI_RECORD_LIMIT} from "./hogphi-hf01.mjs";
import {SKILLPACK_LIMIT} from "./academy-skillpack.mjs";

const load=async(file,limit)=>{
  if(!file||file.size>limit)throw Error("Choose a file no larger than "+(limit/1024)+" KiB.");
  return new TextDecoder("utf-8",{fatal:true,ignoreBOM:true}).decode(await file.arrayBuffer());
};
export function AscendancyEducation({id,desk,pin,inventoryConfirmed}){
  const [enrollment,setEnrollment]=useState(null),[pack,setPack]=useState(null),[receipt,setReceipt]=useState("");
  const [record,showRecord]=useState(null),[curriculum,showCurriculum]=useState(null);
  const [error,say]=useState(""),[busy,wait]=useState(false);
  const active=useRef(false);
  const review=(kind)=>async e=>{
    if(!e.nativeEvent.isTrusted||active.current)return;
    active.current=true;wait(true);say("");
    try{
      if(kind==="enrollment"){
        showRecord(null);
        showRecord(await inspectEnrollment({raw:await load(enrollment,HOGPHI_RECORD_LIMIT),
          expectedReceipt:receipt.trim()||null,id,desk,pin,inventoryConfirmed}));
      }else{
        showCurriculum(null);
        showCurriculum(await inspectCurriculum(await load(pack,SKILLPACK_LIMIT)));
      }
    }catch(err){say(err instanceof Error?err.message:"File could not be reviewed.");}
    finally{active.current=false;wait(false);}
  };
  return <details>
    <summary>HogΦ · Education Exchange</summary>
    <p>Review files offline. An enrollment is not a qualification. A SkillPack contains instruction and public practice, not an unseen exam or proof of training. These previews never bind the two together, enroll this desk, save records, or change permissions.</p>
    <fieldset disabled={busy}>
      <legend>HogΦ HΦ01 enrollment</legend>
      <label>Choose enrollment record<input type="file" accept=".json" onChange={e=>{setEnrollment(e.target.files?.[0]??null);showRecord(null);say("");}}/></label>
      <label>Expected enrollment receipt (optional)<input value={receipt} maxLength={64} onChange={e=>{setReceipt(e.target.value);showRecord(null);say("");}}/></label>
      <button type="button" disabled={!enrollment} onClick={review("enrollment")}>Review HogΦ enrollment file</button>
      {record&&<section aria-label="HogΦ enrollment review">
        <p>{record.student} · {record.stage} · competence unverified</p>
        <p>{record.claimedModel.name} · <code>{record.claimedModel.digest}</code> · {record.modelStatus}</p>
        <p>{record.receiptStatus} · unsigned integrity receipt, not authentication · <code>{record.receipt}</code></p>
      </section>}
    </fieldset>
    <fieldset disabled={busy}>
      <legend>ΦMadaPrime public practice</legend>
      <label>Choose curriculum packet<input type="file" accept=".phiskillpack,.json" onChange={e=>{setPack(e.target.files?.[0]??null);showCurriculum(null);say("");}}/></label>
      <button type="button" disabled={!pack} onClick={review("curriculum")}>Review Academy curriculum file</button>
      {curriculum&&<section aria-label="Academy curriculum review">
        <p>{curriculum.stage} · {curriculum.courses.join(" + ")} · {curriculum.fixtures} public sets</p>
        <p>{curriculum.version} · instruction and public practice only · <code>{curriculum.sha256}</code></p>
      </section>}
    </fieldset>
    {error&&<p role="alert">{error}</p>}
  </details>;
}
