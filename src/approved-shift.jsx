import React,{useEffect,useRef,useState} from "react";
import {invoke} from "@tauri-apps/api/core";
import {useOfficeJob} from "./office-jobs.jsx";
import {eligible,prepare,execute} from "./approved-shift.mjs";
import {AgentFigure} from "./office-team.jsx";

export function ApprovedShift({inbox}){
  const [ids,select]=useState([]),[models,inventory]=useState([]),[choice,pick]=useState("");
  const [plan,stage]=useState(null),[busy,lock]=useState(false),[log,record]=useState([]);
  const [notice,say]=useState("Select in run order. Only queued briefs up to 4,096 bytes without linked work appear.");
  const job=useOfficeJob(),stop=useRef(false),active=useRef(false),cancel=useRef(job.cancel);
  cancel.current=job.cancel;
  useEffect(()=>{stop.current=false;return ()=>{stop.current=true;cancel.current().catch(()=>{});};},[]);
  const click=fn=>e=>{if(e.nativeEvent.isTrusted&&!active.current)fn();};
  async function load(){
    active.current=true;lock(true);pick("");inventory([]);say("Checking installed models…");
    try{
      const list=await invoke("native_local_models");
      inventory(list);say(list.length?"Choose a model for this shift.":"No eligible model found.");
    }catch(err){say(String(err));}
    finally{lock(false);active.current=false;}
  }
  function review(){
    try{stage(prepare(inbox.board,ids,models[choice]));record([]);say("Review each brief below. Approval applies once.");}
    catch(err){say(String(err));}
  }
  async function start(){
    active.current=true;lock(true);stop.current=false;say("Shift running. Keep this inbox open.");
    try{
      await execute(plan,{
        read:()=>invoke("native_desk_inbox",{request:null}),sessions:()=>invoke("dream_sessions"),
        run:params=>job.run("native_shift_plan",params),
        link:inbox.update,stopped:()=>stop.current,
        progress:(i,state,digest)=>record(old=>[...old.slice(0,i),{state,digest}])
      });
      say("Shift finished. Open each task’s Activity to read the proposals.");
    }catch(err){say("Shift halted. "+String(err)+" No automatic retries.");}
    finally{lock(false);active.current=false;}
  }
  function halt(){
    stop.current=true;say("Stopping after any pending operation. A link already submitted may finish.");
    job.cancel().catch(()=>say("Provider stop unconfirmed. No further briefs will start."));
  }
  const tasks=plan?.tasks??inbox.tasks.filter(eligible);
  return <section className="shift" aria-label="Approved shift">
    <h3>Approved shift · {ids.length} / 3</h3>
    <p>One local Ollama proposal per brief, in order. Automatic device · 8,192 context · 2,048 output tokens each · 300 seconds per generation. Only the saved role and brief go into each fresh session. Replies stay in local history. No project access or dispatch.</p>
    <p role="status">{notice}</p>
    {!plan?<><button disabled={busy} onClick={click(load)}>Check local models</button>{" "}
      <select aria-label="Shift model" disabled={busy} value={choice} onChange={e=>pick(e.target.value)}>
        <option value="">Choose installed model</option>
        {models.map((m,i)=><option key={i} value={i}>{m.name}</option>)}
      </select>{" "}
      <button className="gold" disabled={busy||!ids.length||!choice} onClick={click(review)}>Review shift</button></>:
      <><strong>{plan.model}</strong><code>{plan.digest}</code>
        {!busy&&!log.length&&<button className="gold" onClick={click(start)}>Approve and run {ids.length}</button>}
        {busy?<button onClick={halt}>Stop shift</button>:<button onClick={click(()=>{stage(null);select([]);record([]);say("Select fresh briefs.");})}>Clear selection</button>}</>}
    {!tasks.length&&<p>No eligible tasks. Save a fresh brief from a worker desk.</p>}
    {tasks.map((t,i)=><label key={t.id}>
      {!plan&&<input type="checkbox" checked={ids.includes(t.id)} disabled={busy||(!ids.includes(t.id)&&ids.length>=3)}
        onChange={e=>select(e.target.checked?[...ids,t.id]:ids.filter(x=>x!==t.id))}/>}
      <AgentFigure index={t.desk-1}/>
      <span><strong>{ids.includes(t.id)?"#"+(ids.indexOf(t.id)+1)+" · ":""}Desk {t.desk} · {t.worker} · {t.role}</strong>
        <pre>{t.brief}</pre>
        {plan&&<small>{log[i]?.state??"Not started"} {log[i]?.digest}</small>}</span>
    </label>)}
  </section>;
}
