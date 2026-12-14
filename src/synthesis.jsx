import React,{useState,useRef,useEffect} from "react";
import {invoke} from "@tauri-apps/api/core";
import {bytes} from "./mission.mjs";
import {admitted,blank,normalize,compile,objective,verify,excerpts,fields,states,sponsorKey,draftKey} from "./synthesis.mjs";

const press=fn=>e=>{if(e.nativeEvent.isTrusted)fn();};
function initial(report){
  try{
    const raw=localStorage.getItem(draftKey);
    return {raw,draft:raw===null?blank(report):normalize(report,JSON.parse(raw))};
  }catch{return {draft:blank(report),blocked:true};}
}
export function Synthesis({report,saved,inbox,visit}){
  if(!admitted(report,saved))return <p>Collective synthesis opens after twelve checked desks and a matching synthesis approval.</p>;
  return <Workspace report={report} saved={saved} inbox={inbox} visit={visit}/>;
}
function Workspace({report,saved,inbox,visit}){
  const [store,remember]=useState(()=>initial(report));
  const [draft,edit]=useState(store.draft),[index,pick]=useState(0),[source,display]=useState([]);
  const [busy,lock]=useState(false),[status,say]=useState(""),[review,setReview]=useState(null);
  const alive=useRef(true);
  useEffect(()=>{alive.current=true;return ()=>{alive.current=false;};},[]);
  const row=report.rows[index],note=draft.notes[index],packet=compile(report,draft);
  const agenda=objective(row.desk,note);
  const table=inbox.tasks.find(t=>t.id===row.id)?.history.some(e=>e.change.kind==="convened");
  function change(next){edit(next);setReview(null);say("Unsaved edits. Save before leaving the board.");}
  function revise(patch){change({...draft,notes:draft.notes.map((n,i)=>i===index?{...n,...patch}:n)});}
  function persist(){
    if(store.blocked||localStorage.getItem(draftKey)!==store.raw)throw Error("Draft changed or unreadable. Reopen the board.");
    const raw=JSON.stringify(draft);
    localStorage.setItem(draftKey,raw);
    remember({raw,draft});say("Draft saved on this device.");
  }
  async function run(action){
    if(busy)return;
    lock(true);say("");setReview(null);
    const recover=jobId=>{
      if(!alive.current)throw Error("Board closed.");
      return invoke("dream_recover",{jobId});
    };
    try{
      if(action==="read"){
        display([]);
        display(await excerpts(inbox.board,row,recover));return;
      }
      if(action==="save"){persist();return;}
      const check=()=>{
        if(!alive.current||JSON.stringify(JSON.parse(localStorage.getItem(sponsorKey)))!==JSON.stringify(saved))
          throw Error("Sponsor decision changed. Recheck the project.");
      };
      check();
      await verify(report,saved,()=>invoke("native_desk_inbox",{request:null}),recover);
      check();persist();
      if(action==="table"){
        visit(row.id,table?null:agenda);return;
      }
      if(action==="review"&&!packet.complete)throw Error("Resolve outstanding findings first.");
      setReview({...packet,decision:action==="review"?"Sponsor reviewed · planning only":"Draft for discussion",utc:new Date().toISOString()});
      say("Evidence rechecked. Copy the local report below to retain this snapshot.");
    }catch(err){say(String(err));}finally{lock(false);}
  }
  return <details className="synthesis">
    <summary>Collective synthesis · {12-packet.outstanding.length} / 12 findings addressed</summary>
    <p>Local operator notes. Save before leaving. Source replies stay out of the report unless copied into notes.</p>
    <p>Original closing lines · {["GO TO BASELINE","REVISE","HOLD","Unclear"].map(label=>label+" "+report.rows.filter(r=>r.checks[0].closing===label).length).join(" · ")}</p>
    <small>Only explicit final lines count. HOLD and REVISE require a recorded issue and resolution. Inspect unclear text. These labels grant no authority.</small>
    {store.blocked&&<p role="alert">A previous draft has different evidence or is unreadable. Preserve it before replacing it.
      <button onClick={press(()=>{try{remember({raw:localStorage.getItem(draftKey),draft});say("Save draft to replace the previous copy.");}catch{say("Storage unavailable.");}})}>Allow replacing prior draft</button></p>}
    <fieldset disabled={busy||inbox.busy}>
      <legend>Desk evidence</legend>
      <p>{row.title} · {row.checks[0].closing}</p>
      <select aria-label="Synthesis desk" value={index} onChange={e=>{pick(+e.target.value);display([]);}}>
        {report.rows.map((r,i)=><option key={r.id} value={i}>{r.desk} · {r.title} · {draft.notes[i].state}</option>)}
      </select>
      <button onClick={press(()=>run("read"))}>Read linked passages</button>
      {source.map(s=><details key={s.id}><summary>Untrusted local evidence · {s.id}</summary>
        <pre>{s.passage}</pre><p>{s.question}</p><pre>{s.review}</pre>{s.revision&&<pre>{s.revision}</pre>}</details>)}
      <label>Finding<textarea maxLength={600} value={note.finding} onChange={e=>revise({finding:e.target.value})}/></label>
      <label>Position <select value={note.state} onChange={e=>revise({state:e.target.value})}>{states.map(s=><option key={s}>{s}</option>)}</select></label>
      <label>Related desk <select value={note.against} onChange={e=>revise({against:+e.target.value})}><option value="0">None</option>
        {report.rows.filter(r=>r.id!==row.id).map(r=><option key={r.id} value={r.desk}>{r.desk} · {r.title}</option>)}</select></label>
      <label>Disagreement or open question<textarea maxLength={400} value={note.issue} onChange={e=>revise({issue:e.target.value})}/></label>
      <label>Resolution and test rationale<textarea maxLength={600} value={note.resolution} onChange={e=>revise({resolution:e.target.value})}/></label>
      {agenda&&<><pre>{agenda}</pre>
        <button disabled={!table&&bytes(agenda)>1200} onClick={press(()=>run("table"))}>{table?"Visit linked table task":"Preview Round Table objective"}</button>
        <small>{table?"Existing objective stays unchanged.":bytes(agenda)+" / 1200 bytes · confirm separately in the task"}</small></>}
    </fieldset>
    <fieldset disabled={busy||inbox.busy}><legend>Implementation plan</legend>
      {fields.map((f,i)=><label key={f}>{f}<textarea maxLength={1000} value={draft.plan[i]} onChange={e=>change({...draft,plan:draft.plan.map((s,j)=>i===j?e.target.value:s)})}/></label>)}
      <p>Outstanding desks · {packet.outstanding.join(", ")||"None"} · No execution authority</p>
      <button disabled={store.blocked} onClick={press(()=>run("save"))}>Save synthesis draft</button>
      <button disabled={store.blocked} onClick={press(()=>run("report"))}>Compile discussion report</button>
      <button disabled={!packet.complete||store.blocked} onClick={press(()=>run("review"))}>Mark plan reviewed</button>
    </fieldset>
    <p role="status">{busy?"Checking local records…":status}</p>
    {review&&<textarea aria-label="Consolidated report" readOnly rows={12} onFocus={e=>e.target.select()} value={JSON.stringify(review,null,2)}/>}
  </details>;
}
