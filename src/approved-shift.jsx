import {Routing} from "./model-routing.jsx";
import {metrics} from "./model-routing.mjs";
import {snapshot,loadShift,saveShift,reconcile} from "./shift-checkpoint.mjs";
import React,{useEffect,useRef,useState} from "react";
import {invoke} from "@tauri-apps/api/core";
import {useOfficeJob} from "./office-jobs.jsx";
import {eligible,prepare,execute} from "./approved-shift.mjs";
import {AgentFigure} from "./office-team.jsx";

export function ApprovedShift({inbox}){
  const [ids,select]=useState([]),[models,inventory]=useState([]),[choice,pick]=useState("");
  const [plan,stage]=useState(null),[busy,lock]=useState(false),[log,record]=useState([]);
  const [notice,say]=useState("Select in run order. Only queued briefs up to 4,096 bytes without linked work appear.");
  const [saved,setSaved]=useState(()=>{try{return loadShift(localStorage);}catch{return false;}});
  const [report,setReport]=useState(null),[resume,setResume]=useState(false);
  const pause=useRef(false);
  async function inspect(){
    active.current=true;lock(true);setReport(null);
    try{
      const board=await inbox.reload();
      const result=reconcile(saved,board,await invoke("dream_sessions"));
      setReport(result);
      say(result.ids.length?"Only untouched briefs can resume. Check the same model and approve again.":"Review the inbox and Dream Desk before closing this report.");
    }catch(err){say(String(err));}
    finally{active.current=false;lock(false);}
  }
  function closeReport(){
    try{
      saveShift(localStorage,saved,null);setSaved(null);setReport(null);
      say("Checkpoint cleared. Inbox and Dream Desk records retained.");
    }catch(err){say(String(err));}
  }
  const job=useOfficeJob(),stop=useRef(false),active=useRef(false),cancel=useRef(job.cancel);
  cancel.current=job.cancel;
  useEffect(()=>{stop.current=false;return ()=>{stop.current=true;cancel.current().catch(()=>{});};},[]);
  const click=fn=>e=>{if(e.nativeEvent.isTrusted&&!active.current)fn();};
  async function load(){
    stop.current=false;active.current=true;lock(true);show(null);pick("");inventory([]);say("Checking installed models…");
    try{
      const list=await invoke("native_local_models");
      inventory(list);say(list.length?"Choose a model for this shift.":"No eligible model found.");
    }catch(err){say(String(err));}
    finally{lock(false);active.current=false;}
  }
  const [ram,setRam]=useState(4),[vram,setVram]=useState(0),[sample,show]=useState(null);
  const gib=n=>(n/2**30).toFixed(2);
  async function capacity({model,digest,budget}){
    show(null);
    const reading=await invoke("native_shift_resources",{model,digest,budget});
    show(reading);
    if(reading?.hold!==null)throw Error(reading?.hold||"Resource check unavailable.");
  }
  async function review(){
    active.current=true;lock(true);say("Checking local memory…");
    try{
      if(resume&&(report.head!==inbox.board.head||models[choice]?.digest!==saved.digest))
        throw Error("Inbox or model changed. Recheck the saved shift and select the original model digest.");
      const next=prepare(inbox.board,ids,models[choice]);
      next.budget={ramGib:ram,vramGib:vram,modelBytes:models[choice].bytes};
      await capacity(next);
      stage(next);record([]);say("Review each brief below. Approval applies once.");}
    catch(err){say(String(err));}
    finally{active.current=false;lock(false);}
  }
  async function start(){
    active.current=true;lock(true);stop.current=false;say("Shift running. Keep this inbox open.");
    try{
      pause.current=false;
      let current=resume?saved:snapshot(plan);
      if(!resume){saveShift(localStorage,null,current);setSaved(current);}
      const offset=current.rows.length-plan.tasks.length;
      setReport(null);setResume(false);
      const outcome=await execute(plan,{
        paused:()=>pause.current,
        read:()=>invoke("native_desk_inbox",{request:null}),sessions:()=>invoke("dream_sessions"),
        capacity,run:params=>job.run("native_shift_plan",{...params,budget:plan.budget}),
        link:inbox.update,stopped:()=>stop.current,
        progress:(i,state,digest,head,runtime)=>{
          if(state==="Requesting local reply"||state==="Linked for review"){
            const next=structuredClone(current);
            const row=next.rows[offset+i];
            if(row.id!==plan.tasks[i].id)throw Error("Shift order changed.");
            if(head){row.state="linked";row.receipt=digest;next.head=head;}
            else row.state="pending";
            saveShift(localStorage,current,next);current=next;setSaved(next);
          }
          record(old=>[...old.slice(0,i),{state,digest,stats:metrics(runtime,plan)}]);
        }
      });
      say(outcome==="paused"?"Paused after linking. Recheck the saved shift to continue.":"Shift finished. Open each task’s Activity to read the proposals.");
    }catch(err){say("Shift halted. "+String(err)+" No automatic retries.");}
    finally{lock(false);active.current=false;setResume(false);}
  }
  function halt(){
    stop.current=true;say("Stopping after any pending operation. A link already submitted may finish.");
    job.cancel().catch(()=>say("Provider stop unconfirmed. No further briefs will start."));
  }
  const summary=saved&&!resume&&(!busy||!plan);
  const tasks=plan?.tasks??(summary||saved===false?[]:inbox.tasks.filter(t=>eligible(t)&&(!resume||ids.includes(t.id))));
  return <section className="shift" aria-label="Approved shift">
    <h3>Approved shift · {ids.length} / 3</h3>
    <p>One local Ollama proposal per brief, in order. Automatic device · 8,192 context · 2,048 output tokens each · 300 seconds per generation. Only the saved role and brief go into each fresh session. Replies stay in local history. No project access or dispatch.</p>
    <p role="status">{notice}</p>
    {saved===false&&<p role="alert">Checkpoint unavailable. Preserve the local profile and inspect storage before running shifts.</p>}
    {summary&&<section className="shift-summary" aria-label="Shift report">
      <h4>Shift report · {saved.rows.filter(r=>r.state==="linked").length} / {saved.rows.length} links recorded</h4>
      <small>Model SHA-256</small><code>{saved.digest}</code>
      {saved.rows.map((row,i)=><p key={row.id}>#{i+1} · {report?.rows[i].status??({linked:"Link recorded",pending:"Attempt uncertain",waiting:"Waiting"})[row.state]}
        <code>{row.id}</code>{row.receipt&&<code>{row.receipt}</code>}</p>)}
      <button onClick={click(inspect)}>Recheck saved shift</button>{" "}
      {!!report?.ids.length&&<button className="gold" onClick={click(()=>{
        select(report.ids);stage(null);record([]);show(null);pick("");inventory([]);setResume(true);
        say("Check local models and select the saved model again.");
      })}>Resume untouched briefs</button>}
      {report&&<button onClick={click(()=>{closeReport();stage(null);select([]);record([]);})}>Clear checkpoint only</button>}
    </section>}
    {resume&&<button disabled={busy} onClick={click(()=>{setResume(false);stage(null);select([]);})}>Return to report</button>}
    {saved===false||summary?null:!plan?<><button disabled={busy} onClick={click(load)}>Check local models</button>{" "}
      <select aria-label="Shift model" disabled={busy} value={choice} onChange={e=>{show(null);pick(e.target.value);}}>
        <option value="">Choose installed model</option>
        {models.map((m,i)=><option key={i} value={i}>{m.name}</option>)}
      </select>{" "}
      {!!models.length&&<Routing key={JSON.stringify([choice,ram,vram,ids])} models={models} choice={choice} choose={v=>{show(null);pick(v);}}
        roles={ids.map(id=>tasks.find(t=>t.id===id)?.role).filter(Boolean)} ram={ram} vram={vram} resumeDigest={resume?saved.digest:null}
        active={active} busy={busy} lock={lock} stop={stop} job={job} say={say}/>}
      {choice&&<div className="shift-budget">
        <strong>Memory budget · one brief at a time</strong>
        <p>Model file {gib(models[choice].bytes)} GiB + 2 GiB overhead + RAM reserve. Estimated only. Automatic device placement.</p>
        RAM reserve <select aria-label="RAM reserve" value={ram} disabled={busy} onChange={e=>{show(null);setRam(+e.target.value);}}>
          {[2,4,6,8,12,16,24,32].map(n=><option key={n} value={n}>{n} GiB</option>)}
        </select>{" "}Free VRAM minimum <select aria-label="Free VRAM minimum" value={vram} disabled={busy} onChange={e=>{show(null);setVram(+e.target.value);}}>
          {[0,1,2,4,6,8,10,12,16,24].map(n=><option key={n} value={n}>{n?n+" GiB":"Observe only"}</option>)}
        </select>
      </div>}
      <button className="gold" disabled={busy||!ids.length||!choice} onClick={click(review)}>Review shift</button></>:
      <><strong>{plan.model}</strong><code>{plan.digest}</code>
        {!busy&&!log.length&&<button className="gold" onClick={click(start)}>Approve and run {ids.length}</button>}
        {busy?<><button onClick={()=>{pause.current=true;say("Pausing after this brief links.");}}>Pause after brief</button>{" "}<button onClick={halt}>Stop shift</button></>:<button onClick={click(()=>{stage(null);if(!resume)select([]);record([]);say("Review selection.");})}>Clear selection</button>}</>}
    {sample&&<div className="shift-budget" aria-label="Resource snapshot">
      <strong>{sample.hold?"Shift held":"Memory check passed"} · last sample</strong>
      <p>RAM available {gib(sample.available)} of {gib(sample.total)} GiB · estimated minimum {gib(sample.required)} GiB</p>
      <p>NVIDIA VRAM {sample.gpu?gib(sample.gpu[0])+" of "+gib(sample.gpu[1])+" GiB free":"unknown"} · {vram?vram+" GiB minimum":"observe only"}</p>
      <small>RAM reserve {ram} GiB · rechecked before every brief. No memory is reserved by the OS.</small>
    </div>}
    {!saved&&saved!==false&&!tasks.length&&<p>No eligible tasks. Save a fresh brief from a worker desk.</p>}
    {tasks.map((t,i)=><label key={t.id}>
      {!plan&&<input type="checkbox" checked={ids.includes(t.id)} disabled={resume||busy||(!ids.includes(t.id)&&ids.length>=3)}
        onChange={e=>select(e.target.checked?[...ids,t.id]:ids.filter(x=>x!==t.id))}/>}
      <AgentFigure index={t.desk-1}/>
      <span><strong>{ids.includes(t.id)?"#"+(ids.indexOf(t.id)+1)+" · ":""}Desk {t.desk} · {t.worker} · {t.role}</strong>
        <pre>{t.brief}</pre>
        {plan&&<small>{log[i]?.state??"Not started"} {log[i]?.digest}</small>}
        {plan&&log[i]?.stats&&<small>{log[i].stats}</small>}</span>
    </label>)}
  </section>;
}
