import React,{useEffect,useRef,useState} from "react";
import {invoke} from "@tauri-apps/api/core";
import {identity} from "./first-breath.mjs";
import {captureTransfer,inspectTransferExam,matchDesk,transferPrompt} from "./academy-transfer.mjs";

export function AcademyTransfer({desk,worker,visit}){
  const [file,setFile]=useState(null),[digest,setDigest]=useState(""),[exam,setExam]=useState(null);
  const [profile,setProfile]=useState(""),[notice,say]=useState(""),[busy,setBusy]=useState(false);
  const active=useRef(false),pending=useRef(false);
  useEffect(()=>{
    active.current=true;
    void identity(desk,worker).then(p=>{if(active.current)setProfile(p);}).catch(()=>{});
    return()=>{active.current=false;};
  },[desk,worker.name,worker.role]);
  const run=fn=>async e=>{
    if(!e.nativeEvent.isTrusted||pending.current)return;
    pending.current=true;setBusy(true);say("");
    try{await fn();}
    catch(err){if(active.current)say(String(err));}
    finally{pending.current=false;if(active.current)setBusy(false);}
  };
  function reset(){setExam(null);say("");}
  async function inspect(){
    setExam(null);
    if(!file||file.size>16384)throw Error("Choose an exam packet up to 16 KiB.");
    const raw=new TextDecoder("utf-8",{fatal:true,ignoreBOM:true}).decode(await file.arrayBuffer());
    const packet=await inspectTransferExam(raw,digest.trim().toLowerCase());
    await matchDesk(packet.body,desk,worker);
    if(active.current){setExam(packet);say("Exam bytes match the supplied digest. Nothing has been sent.");}
  }
  async function download(){
    await matchDesk(exam.body,desk,worker);
    const history=await invoke("dream_sessions");
    const matches=history.filter(row=>row.session_id===exam.body.id);
    if(matches.length!==1)throw Error(matches.length?"Multiple attempts found. A single-attempt submission cannot be exported.":"No saved attempt for this exam.");
    const jobId=matches[0].job_id;
    const bundle=await invoke("dream_recover",{jobId,educationWitness:true});
    if(bundle?.start?.data?.job_id!==jobId)throw Error("Saved job identity changed.");
    const raw=await captureTransfer(exam,bundle);
    if(!active.current)return;
    const url=URL.createObjectURL(new Blob([raw],{type:"application/json"}));
    const link=document.createElement("a");
    link.href=url;link.download=exam.body.id+".phitransfer-result";link.click();
    setTimeout(()=>URL.revokeObjectURL(url),1000);
    say("Private submission download requested · "+JSON.parse(raw).sha256);
  }
  return <details className="academy-results">
    <summary>Independent transfer exam · private</summary>
    <p>A separate examiner prepares an unseen question and retains the answer key. Use only an exam and digest you obtained from that examiner. This is evidence for one question, not qualification.</p>
    {profile&&<p>Desk {desk} · {worker.role} · profile fingerprint <code>{profile}</code></p>}
    <fieldset disabled={busy}>
      <label>Choose a transfer exam<input type="file" accept=".phitransfer,.json" onChange={e=>{setFile(e.target.files?.[0]??null);reset();}}/></label>
      <label>Expected exam digest<input value={digest} maxLength={64} onChange={e=>{setDigest(e.target.value);reset();}}/></label>
      <button disabled={!file||digest.length!==64} onClick={run(inspect)}>Inspect transfer exam</button>
      {exam&&<section>
        <p>Pinned model: {exam.body.model.name} · <code>{exam.body.model.digest}</code></p>
        <pre className="transfer-question">{transferPrompt(exam.body)}</pre>
        <button onClick={run(async()=>{
          await matchDesk(exam.body,desk,worker);
          if(active.current)visit({desk:String(desk).padStart(2,"0"),worker:worker.name,role:worker.role,idea:transferPrompt(exam.body),
            academy:{arm:"transfer exam",instructions:"",session:exam.body.id,transfer:exam.body.model,examPrompt:transferPrompt(exam.body)}});
        })}>Stage transfer exam in Dream Desk</button>
        <button onClick={run(download)}>Download private submission</button>
        <p>Reopen this exam after the run to export its native evidence. Review the file before sharing: it contains the question, reply, model identity, and receipts.</p>
      </section>}
    </fieldset>
    <p role="status">{notice}</p>
  </details>;
}
