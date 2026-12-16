import {Academy} from "./academy.jsx";
import {Payroll} from "./payroll.jsx";
import {Staffing} from "./staffing.jsx";
import {FirstBreath} from "./first-breath.jsx";
import {Rehearsal} from "./rehearsal.jsx";
import {Mission,Handoff,PeerReview} from "./mission.jsx";
import {ApprovedShift} from "./approved-shift.jsx";
import {RunHistory} from "./worktree.jsx";
import React,{useEffect,useLayoutEffect,useRef,useState} from "react";
import {invoke} from "@tauri-apps/api/core";
import {AgentFigure} from "./office-team.jsx";
import {OPERATORS} from "./thinktank-model.mjs";
import "./desk-inbox.css";

const number=n=>String(n).padStart(2,"0");
const roleName=id=>OPERATORS.find(x=>x.id===id)?.name??id;
const bytes=s=>new TextEncoder().encode(s).length;
const stageName={queued:"Queued",active:"Active",held:"On hold",archived:"Archived"};
const stamp=ms=>new Date(ms).toLocaleString(undefined,{month:"short",day:"numeric",hour:"numeric",minute:"2-digit"});
const openCount=(tasks,n)=>tasks.filter(t=>t.stage!=="archived"&&(!n||t.desk===n)).length;
const clicked=fn=>e=>{if(e.nativeEvent.isTrusted)fn();};

export function useDeskInbox(enabled){
  const [board,setBoard]=useState(null),[busy,setBusy]=useState(false);
  const [error,setError]=useState(""),[panel,setPanel]=useState(null);
  const seq=useRef(0),lock=useRef(false);
  async function request(change=null){
    if(!enabled||lock.current)return null;
    lock.current=true;
    const turn=++seq.current;
    setBusy(true);setError("");
    try{
      const next=await invoke("native_desk_inbox",{request:change});
      if(turn!==seq.current)return null;
      if(!Array.isArray(next?.tasks)||!/^[a-f0-9]{64}$/.test(next.head))throw Error("Invalid inbox response.");
      setBoard(next);return next;
    }catch(err){
      if(turn===seq.current)setError(String(err));
      return null;
    }finally{if(turn===seq.current){lock.current=false;setBusy(false);}}
  }
  useEffect(()=>{
    if(enabled)void request();
    else{setBoard(null);setPanel(null);setError("");setBusy(false);}
    return ()=>{seq.current++;lock.current=false;};
  },[enabled]);
  const tasks=enabled&&board?board.tasks:[];
  return {board,tasks,busy,error,panel,close:()=>setPanel(null),
    count:n=>openCount(tasks,n),reload:()=>request(),
    open:(desk=0,id=null,payroll=false)=>setPanel({desk,id,payroll}),
    update:(id,action,head=board?.head)=>request({id,head,action})};
}

export function DeskAssignment({inbox,number:n,worker,brief,changed,onClose}){
  const [id]=useState(()=>crypto.randomUUID());
  const canSave=!!inbox.board&&!changed&&brief.trim()&&bytes(brief)<=8192;
  async function assign(){
    const saved=await inbox.update(id,{kind:"assign",desk:n,worker:worker.name,role:worker.role,brief});
    if(saved){onClose();inbox.open(n,id);}
  }
  return <>
    <div className="inbox-entry">
      <button type="button" disabled={!canSave||inbox.busy} onClick={clicked(assign)}>Save to inbox</button>
      <button type="button" disabled={inbox.busy} onClick={clicked(()=>{onClose();inbox.open(n);})}>Desk inbox · {inbox.count(n)}</button>
    </div>
    <small>Save the brief, worker and role on this PC. No project files or model calls.</small>
    {bytes(brief)>8192&&<p role="alert">Brief exceeds 8,192 UTF-8 bytes.</p>}
    {inbox.error&&<p role="alert">{inbox.error} <button type="button" onClick={clicked(inbox.reload)}>Reload inbox</button></p>}
  </>;
}

function historyText(c){
  switch(c.kind){
    case "moved":return stageName[c.stage];
    case "replied":return "Reply linked · "+c.digest.slice(0,12);
    case "convened":return "Round Table linked · "+c.genesis.slice(0,12);
    case "reviewed":return "Human review · "+c.decision+" · "+c.roles.join(", ");
  }
}
function SavedReply({record,task,compare}){
  const [open,setOpen]=useState(false),[reply,setReply]=useState(""),[error,setError]=useState("");
  async function read(){
    if(open){setOpen(false);setReply("");return;}
    setError("");
    try{
      const saved=await invoke("dream_recover",{jobId:record.jobId});
      const req=saved.start.data.request,p=saved.finish?.data.proposal;
      if(saved.authority!=="none"||saved.finish?.sha256!==record.digest||req.session_id!==task.id||
        req.role!==task.role||req.idea!==task.brief||p?.completion!=="STOP_REPORTED"||typeof p.response!=="string")
        throw Error("The saved reply does not match the task record.");
      setReply(p.response);setOpen(true);
    }catch(err){setError(String(err));}
  }
  return <div><button type="button" onClick={clicked(read)}>{open?"Hide reply":"Read linked reply"}</button>
    {error&&<p role="alert">{error}</p>}
    {open&&<><pre>{reply}</pre>{compare&&<button type="button" onClick={clicked(()=>compare(reply))}>Review as proposed source</button>}</>}
  </div>;
}

function TaskDetail({task:t,inbox,onVisit,profiles,agenda}){
  const [objective,setObjective]=useState(agenda??(bytes(t.brief)<=1200?t.brief:""));
  const [issue,setIssue]=useState(""),[opening,setOpening]=useState(false);
  const table=t.history.find(e=>e.change.kind==="convened")?.change;
  const archived=t.stage==="archived",busy=inbox.busy||opening;
  const link={id:t.id,worker:t.worker,role:t.role,desk:number(t.desk),idea:t.brief};
  async function openTable(){
    setIssue("");setOpening(true);
    try{
      const view=await invoke("native_round_open",{id:t.id});
      if(view?.id!==t.id||view.rows?.[0]?.head!==table.genesis||view.objective!==table.objective)
        throw Error("This table differs from its original task. Recheck local history.");
      onVisit({...link,room:"round-table",view});
    }catch(err){setIssue(String(err));}finally{setOpening(false);}
  }
  return <article className="inbox-detail" aria-label="Task details">
    <div className="inbox-person">
      <div className="inbox-photo"><AgentFigure index={t.desk-1}/></div>
      <div><small>DESK {number(t.desk)} &nbsp; / &nbsp; {roleName(t.role)} AT ASSIGNMENT</small>
        <h3>{t.worker}</h3><span>{stamp(t.created)} · {t.id.slice(0,8)}</span></div>
    </div>
    <fieldset disabled={busy} className="stage-actions"><legend>Task status</legend>
      {(archived?["queued"]:Object.keys(stageName)).map(s=><button type="button" key={s}
        aria-pressed={t.stage===s} disabled={s===t.stage}
        onClick={clicked(()=>inbox.update(t.id,{kind:"move",stage:s}))}>{archived?"Reopen task":stageName[s]}</button>)}
    </fieldset>
    <p className="inbox-fine">Status is set by you. It never starts, stops or certifies work.</p>
    <h4>Saved brief</h4><pre className="inbox-paper">{t.brief}</pre>
    {!archived&&<div className="task-actions">
      <button type="button" className="gold" disabled={busy} onClick={clicked(()=>onVisit(link))}>Open in Dream Desk</button>
      <button type="button" disabled={busy} onClick={clicked(()=>onVisit({...link,room:"project"}))}>Compare source</button>
    </div>}
    {!archived&&<p className="inbox-fine">To recover an unlinked reply, open Dream Desk and choose the matching task in local history.</p>}
    {table?<div className="inbox-table">
      <h4>Round Table</h4><p>{table.objective}</p>
      <button type="button" disabled={busy||archived} onClick={clicked(openTable)}>Open linked table</button>
      {issue&&<p role="alert">{issue}</p>}
    </div>:!archived&&<details className="inbox-table" open={agenda?true:undefined}><summary>Start a Round Table</summary>
      <label>Shared objective<textarea rows="3" maxLength={1200} value={objective} onChange={e=>setObjective(e.target.value)}/></label>
      <p>{bytes(objective)} / 1,200 bytes · Only this objective is shared on subsequent confirmed turns. Creating a session calls no model.</p>
      <button type="button" disabled={busy||!objective.trim()||bytes(objective)>1200}
        onClick={clicked(()=>inbox.update(t.id,{kind:"convene",objective}))}>Create linked table</button>
    </details>}
    <RunHistory taskId={t.id} context={archived?null:{task:t,inbox,profiles}}/>
    <h4>Activity</h4>
    {[...t.history].reverse().map(({at,change:c},index)=><div className="task-event" key={t.history.length-index}>
      <small>{stamp(at)}</small> {historyText(c)}
      {c.kind==="replied"&&<SavedReply record={c} task={t}
        compare={archived?null:source=>onVisit({...link,room:"project",source})}/>}
      {!archived&&c.kind==="replied"&&<Handoff task={t} record={c} inbox={inbox} profiles={profiles}/>}
      {!archived&&c.kind==="replied"&&<PeerReview task={t} record={c} inbox={inbox} profiles={profiles}/>}
      {c.kind==="reviewed"&&<code>{c.roundHead}</code>}
    </div>)}
    <div className="task-event"><small>{stamp(t.created)}</small> Assigned · queued</div>
  </article>;
}

export function InboxDialog({inbox,onVisit,profiles,readProfile}){
  const dialog=useRef(null);
  const [mission,preview]=useState(false);
  const [rehearsal,simulate]=useState(inbox.panel.payroll?"payroll":false);
  const [agenda,setAgenda]=useState(null);
  const [shift,showShift]=useState(false);
  const [desk,setDesk]=useState(inbox.panel.desk),[selected,setSelected]=useState(inbox.panel.id);
  const [archived,setArchived]=useState(false);
  useLayoutEffect(()=>{
    const node=dialog.current,prior=document.activeElement;
    node.showModal();
    return ()=>{node.close();if(prior?.isConnected)prior.focus({preventScroll:true});};
  },[]);
  const list=inbox.tasks.filter(t=>(desk===0||t.desk===desk)&&(t.stage==="archived")===archived).reverse();
  const current=list.find(t=>t.id===selected)??list[0];
  return <dialog ref={dialog} className="inbox-dialog" aria-labelledby="inbox-heading" onCancel={e=>{e.preventDefault();inbox.close();}}>
    <header><div><small>Φ &nbsp; PRIVATE OFFICE &nbsp; / &nbsp; ON THIS PC</small><h2 id="inbox-heading">Task inbox</h2></div>
      {!import.meta.env.VITE_PUBLIC_PAGES&&!mission&&!shift&&!rehearsal&&<button disabled={inbox.busy} onClick={clicked(()=>simulate("staff"))}>Auto-Assign Brain Models</button>}
      {!import.meta.env.VITE_PUBLIC_PAGES&&!mission&&!shift&&!rehearsal&&<button className="gold" onClick={clicked(()=>simulate("payroll"))}>ANC payroll</button>}
      {!import.meta.env.VITE_PUBLIC_PAGES&&!mission&&!shift&&!rehearsal&&<button onClick={clicked(()=>simulate("academy"))}>Academy</button>}
      {!mission&&!shift&&!rehearsal&&<button type="button" disabled={inbox.busy}
        onClick={clicked(()=>{preview(true);simulate("test");})}>First Breath</button>}
      {!rehearsal&&!shift&&<button disabled={inbox.busy} onClick={()=>preview(!mission)}>{mission?"Back to tasks":"Mission prep"}</button>}
      {!mission&&!rehearsal&&<button type="button" disabled={inbox.busy} onClick={clicked(()=>showShift(!shift))}>{shift?"Back to tasks":"Approved shift"}</button>}
      {!shift&&!rehearsal&&<button type="button" onClick={clicked(inbox.reload)} disabled={inbox.busy}>Refresh</button>}
      <button type="button" aria-label="Close task inbox" onClick={inbox.close}>×</button></header>
    {inbox.error&&<p role="alert">{inbox.error}</p>}
    {!import.meta.env.VITE_PUBLIC_PAGES&&rehearsal==="staff"&&<Staffing readProfile={readProfile} close={()=>simulate(false)}/>}
    {(rehearsal==="test"||rehearsal==="aptitude")&&<FirstBreath aptitude={rehearsal==="aptitude"} readProfile={readProfile} profiles={profiles} close={()=>simulate(false)}/>}
    {rehearsal===true&&<Rehearsal close={()=>simulate(false)}/>}
    {!import.meta.env.VITE_PUBLIC_PAGES&&rehearsal==="payroll"&&<Payroll inbox={inbox} profiles={profiles} close={()=>simulate(false)}/>}
    {!import.meta.env.VITE_PUBLIC_PAGES&&rehearsal==="academy"&&<Academy profiles={profiles} initialDesk={desk} visit={onVisit} close={()=>simulate(false)}/>}
    {rehearsal==="staff"||rehearsal==="payroll"||rehearsal==="academy"?null:mission?<Mission hidden={!!rehearsal} aptitude={()=>simulate("aptitude")} qualify={()=>simulate("test")} simulate={()=>simulate(true)} inbox={inbox} profiles={profiles} visit={(id,text)=>{const t=inbox.tasks.find(x=>x.id===id);if(t){setAgenda(text?{id,text}:null);setSelected(id);setDesk(t.desk);setArchived(t.stage==="archived");preview(false);}}}/>:shift?<ApprovedShift inbox={inbox}/>:<div className="inbox-body">
      <section className="inbox-list" aria-label="Saved tasks">
        <select aria-label="Filter by desk" value={desk} onChange={e=>{setDesk(Number(e.target.value));setSelected(null);}}>
          {Array.from({length:13},(_,n)=><option value={n} key={n}>{n?"Desk "+number(n):"All desks"}</option>)}
        </select>
        <div className="inbox-filters">{[false,true].map(old=><button key={String(old)} type="button" aria-pressed={archived===old}
          onClick={()=>{setArchived(old);setSelected(null);}}>{old?"Archived":"Open"} · {inbox.tasks.filter(t=>(!desk||t.desk===desk)&&(t.stage==="archived")===old).length}</button>)}</div>
        <div className="inbox-items">
          {list.map(t=><button type="button" key={t.id} aria-pressed={current===t} onClick={()=>setSelected(t.id)}>
            <small>{number(t.desk)} &nbsp; {t.worker} <b data-stage={t.stage}>{stageName[t.stage]}</b></small>
            <strong>{t.brief}</strong><span>{stamp(t.created)} · {roleName(t.role)}</span></button>)}
        </div>
      </section>
      {current?<TaskDetail agenda={agenda?.id===current.id?agenda.text:null} profiles={profiles} task={current} key={current.id} inbox={inbox} onVisit={onVisit}/>:
        <div className="inbox-empty"><h3>{inbox.busy?"Loading…":inbox.error?"Inbox unavailable":archived?"No archived tasks":"No open tasks"}</h3>
          <p>Choose a worker on the office floor, type a brief and select <strong>Save to inbox</strong>.</p></div>}
    </div>
    }
    <footer><span>{inbox.board?inbox.tasks.length+"/96 tasks · "+inbox.board.count+"/512 events":"No local snapshot"}</span>
      {inbox.board&&<span title={inbox.board.head}>History · {inbox.board.head.slice(0,12)}</span>}</footer>
  </dialog>;
}

// Only the native service may read and validate evidence to attach to an assignment.
export function AttachEvidence({inbox,link,action,disabled,children}){
  const [message,setMessage]=useState(""),[attached,setAttached]=useState(false);
  if(!link?.id||!inbox)return null;
  const saved=inbox.tasks.find(t=>t.id===link.id)?.history.some(({change:c})=>
    (action.kind==="reply"&&c.kind==="replied"&&c.jobId===action.jobId)||
    (action.kind==="review"&&c.kind==="reviewed"&&c.roundHead===action.roundHead));
  if(saved&&!attached)return <p className="desk-handoff">Already linked to desk {link.desk}.</p>;
  const save=async()=>{
    const next=await inbox.update(link.id,action);
    if(next){setAttached(true);setMessage("Linked to desk "+link.desk+". No new work started.");}
    else setMessage("No link confirmed. Check the task inbox before retrying.");
  };
  return <div className="task-evidence">
    <button type="button" disabled={disabled||inbox.busy||attached} onClick={clicked(save)}>{children}</button>
    <span role="status">{message} {message&&!attached?inbox.error:""}</span>
  </div>;
}
