import React,{useEffect,useRef,useState} from "react";
import {identity} from "./first-breath.mjs";
import {FORMATION_LIMIT} from "./academy-formation.mjs";
import {ensembleRecord,prepareEnsemble,SESSION_WINDOWS,startReview,stepReview} from "./academy-ensemble.mjs";

const now=()=>({wall:Date.now(),mono:performance.now()});
const empty=()=>[{file:null,pin:""},{file:null,pin:""}];
async function read({file,pin}){
  if(!file||file.size>FORMATION_LIMIT)throw Error("Choose a formation file up to 16 KiB for each seat.");
  return {raw:new TextDecoder("utf-8",{fatal:true,ignoreBOM:true}).decode(await file.arrayBuffer()),
    pin:pin.trim().toLowerCase()};
}
export function AcademyEnsemble({desk,worker}){
  const [inputs,setInputs]=useState(empty),[seconds,duration]=useState(300),[plan,setPlan]=useState(null);
  const [review,setReview]=useState(null),[busy,setBusy]=useState(false),[notice,say]=useState("");
  const active=useRef(false),pending=useRef(false),scope=useRef(worker);
  scope.current=worker;
  useEffect(()=>{active.current=true;return()=>{active.current=false;};},[]);
  const open=review?.value.status==="open";
  useEffect(()=>{
    if(!open)return;
    const tick=()=>setReview(r=>r?.value.status==="open"?{...r,value:
      stepReview(r.value,scope.current===r.worker?now():null)}:r);
    const id=setInterval(tick,250);
    return()=>clearInterval(id);
  },[open]);
  const act=fn=>async e=>{
    if(!e.nativeEvent.isTrusted||pending.current)return;
    pending.current=true;setBusy(true);say("");
    try{await fn();}catch(err){if(active.current)say(String(err));}
    finally{pending.current=false;if(active.current)setBusy(false);}
  };
  function edit(i,key,value){
    setInputs(inputs.map((row,k)=>k===i?{...row,[key]:value}:row));setPlan(null);say("");
  }
  async function prepare(){
    setPlan(null);
    const next=await prepareEnsemble(await Promise.all(inputs.map(read)),{desk,role:worker.role,profile:await identity(desk,worker)},seconds);
    if(active.current&&scope.current===worker){setPlan({next,worker});say("Two pinned seats verified. No models checked or started.");}
  }
  function start(){
    if(scope.current!==plan.worker)throw Error("Desk profile changed. Preview again.");
    setReview({value:startReview(plan.next,now()),worker});setPlan(null);
  }
  function end(){
    setReview(r=>({...r,value:stepReview(r.value,scope.current===r.worker?now():null,true)}));
  }
  async function download(){
    const raw=await ensembleRecord(review.value);
    if(!active.current)return;
    const url=URL.createObjectURL(new Blob([raw],{type:"application/json"}));
    const a=document.createElement("a");a.href=url;a.download="desk-"+desk+".phiensemble";a.click();
    setTimeout(()=>URL.revokeObjectURL(url),1000);
    say("Private review record download requested · "+JSON.parse(raw).sha256);
  }
  const shown=review?.value.plan??plan?.next;
  return <details className="academy-results">
    <summary>Temporary multi-model formation</summary>
    <p>Review two pinned designs for one desk: a proposer and a challenger. Neither seat runs a model or receives the other seat’s context. Closing Academy or restarting discards the session.</p>
    <fieldset disabled={busy}>
      {!review&&<>
        {inputs.map((row,i)=>{const label=i===0?"Proposer":"Challenger";return <div key={label}>
          <label>{label} formation file<input type="file" accept=".phigenome,.json" onChange={e=>edit(i,"file",e.target.files?.[0]??null)}/></label>
          <label>{label} formation digest<input value={row.pin} maxLength={64} onChange={e=>edit(i,"pin",e.target.value)}/></label>
        </div>;})}
        <label>Formation review duration<select value={seconds} onChange={e=>{duration(Number(e.target.value));setPlan(null);}}>
          {SESSION_WINDOWS.map(n=><option key={n} value={n}>{n/60} min</option>)}
        </select></label>
        <button disabled={!inputs.every(x=>x.file&&x.pin.length===64)} onClick={act(prepare)}>Preview two-model formation</button>
      </>}
      {shown&&<section>
        {shown.body.seats.map(s=><div key={s.seat}><strong>{s.seat} · {s.model.name}</strong><code>{s.model.digest}</code>
          <p>Modules: {s.modules.map(m=>m.id).join(" → ")||"none"}</p></div>)}
        <p>{shown.body.seconds/60} min · availability not checked · no authority or inherited credit</p>
        <code>{shown.sha256}</code>
      </section>}
      {plan&&<button onClick={act(start)}>Open temporary review</button>}
      {review&&<section>
        <p>Review status: {review.value.status}{open&&" · "+Math.max(0,
          Math.ceil((shown.body.seconds*1000-review.value.elapsedMs)/1000))+" s remaining"}</p>
        {open?<button onClick={act(end)}>Close temporary review</button>:<>
          <button onClick={act(download)}>Download private formation review</button>
          <button onClick={()=>{setReview(null);setInputs(empty());say("");}}>Discard formation review</button>
        </>}
      </section>}
    </fieldset>
    <p role="status">{notice}</p>
  </details>;
}
