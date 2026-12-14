import React,{useRef,useState} from "react";
import {invoke} from "@tauri-apps/api/core";
import {AttachEvidence} from "./desk-inbox.jsx";
import {nativeOffice} from "./native-planning.jsx";

const LIMIT=12;
const utf8=new TextEncoder();
const pick=(e)=>e.nativeEvent?.isTrusted===true;
const kinds=[["note","Discussion note"],["disagreement","Record disagreement"],["review","Human review"],["plan","Assemble reviewable plan"],["checkpoint","Save checkpoint"]];
const key=(x)=>String(x??"").replaceAll("_"," ");
const isRole=id=>id==="monday"||id.startsWith("ori:")||id.startsWith("foundry:");
function chosen(text,rows,limit,pack=false){
  if(!text.trim())return [];
  const parts=text.trim().split(/\s*,\s*/);
  const refs=parts.map(s=>Number(s));
  if(parts.some(s=>!/^\d+$/.test(s))||refs.some(n=>!Number.isSafeInteger(n)||!rows.some(r=>r.seq===n)))
    throw Error("Choose existing event numbers, separated by commas.");
  if(new Set(refs).size!==refs.length||refs.length>limit)throw Error("Choose at most "+limit+" distinct event numbers.");
  if(refs.some(n=>{
    const e=rows.find(r=>r.seq===n)?.event;
    if(pack)return !["note","disagreement","imported"].includes(e?.kind)&&!(e?.kind==="finished"&&e.contribution);
    return ["reserved","packet_prepared"].includes(e?.kind);
  }))throw Error(pack?"Choose notes, disagreements or completed contributions. Checkpoints, raw artifacts and uncompleted turns are not sharable.":"Choose a reviewable record, not a pending turn or a packet preparation record.");
  return refs.sort((a,b)=>a-b);
}
const eventText=row=>{
  const e=row.event??{};
  if(typeof e.contribution?.text==="string")return e.contribution.text;
  if(typeof e.reply?.text==="string")return e.reply.text;
  for(const k of ["text","summary","response","output","title","objective"])if(typeof e[k]==="string")return e[k];
  return "";
};
function excerpt(row){
  const e=row?.event??{};
  const t=eventText(row);
  if(e.kind!=="finished"||utf8.encode(t).length<=1000)return t;
  let prefix="",length=0;
  for(const c of t){const bytes=utf8.encode(c).length;if(length+bytes>1000)break;prefix+=c;length+=bytes;}
  return prefix+" [reference excerpt truncated]";
}
export function RoundTable({assignment,inbox}){
  const linked=assignment?.view;
  const [sessions,setSessions]=useState(null),[view,setView]=useState(linked??null);
  const [notice,setNotice]=useState(linked?"Task session replayed. No participant called.":"Load the local desk to discover saved sessions.");
  const [title,setTitle]=useState(""),[objective,setObjective]=useState("");
  const [mode,setMode]=useState("note"),[text,setText]=useState(""),[decision,setDecision]=useState("defer");
  const [refs,setRefs]=useState(""),[role,setRole]=useState(""),[input,setInput]=useState("");
  const [model,setModel]=useState(""),[models,setModels]=useState([]),[digest,setDigest]=useState("");
  const [observed,setObserved]=useState(null);
  const [preview,setPreview]=useState(null),[page,setPage]=useState(0),[busy,setBusy]=useState(false),[job,setJob]=useState(null);
  const lock=useRef(false);
  if(!nativeOffice)return null;
  const run=async(label,fn)=>{
    if(lock.current)return;
    lock.current=true;setBusy(true);setNotice(label);
    try{await fn();}catch(err){setNotice(err instanceof Error?err.message:String(err));}
    finally{lock.current=false;setBusy(false);}
  };
  function show(next){
    if(!next||typeof next.head!=="string"||!Array.isArray(next.rows))throw Error("Unexpected local Round Table view.");
    if(view?.id!==next.id){setRefs("");setInput("");setText("");setDigest("");}
    setView(next);setPage(0);setPreview(null);
    const ids=(next.people??[]).map(p=>p.id).filter(id=>typeof id==="string"&&isRole(id));
    setRole(old=>ids.includes(old)?old:ids[0]??"");
    setSessions(old=>[...((old??[]).filter(x=>x.id!==next.id)),{id:next.id,title:next.title,head:next.head}].sort((a,b)=>a.title.localeCompare(b.title)));
  }
  const click=fn=>e=>{if(pick(e))fn();};
  const refresh=()=>run("Reading saved sessions…",async()=>{
    const list=await invoke("native_round_list");
    if(!Array.isArray(list))throw Error("Unexpected local session inventory.");
    setSessions(list);setNotice(list.length?"Select a session or create a new one.":"No saved sessions yet.");
  });
  const open=id=>run("Replaying the saved session…",async()=>{
    show(await invoke("native_round_open",{id}));
    setNotice("Replayed from local history. No participant was asked to run.");
  });
  const create=()=>run("Creating the local session…",async()=>{
    show(await invoke("native_round_create",{id:crypto.randomUUID(),title:title.trim(),objective:objective.trim()}));
    setTitle("");setObjective("");setNotice("Session created. Nothing was sent to a participant.");
  });
  const apply=()=>run("Appending a session event…",async()=>{
    const action=mode==="checkpoint"?{kind:mode,text:text.trim()}:mode==="plan"?{kind:mode,refs:chosen(refs,view.rows,12)}:
      {kind:mode,text:text.trim(),refs:chosen(refs,view.rows,12),...(mode==="review"?{decision}:{})};
    show(await invoke("native_round_apply",{id:view.id,head:view.head,action}));
    setText("");setRefs("");setNotice("Recorded locally. This is not execution or repository authorization.");
  });
  const staged=which=>{
    try{
      if(lock.current||!view)return;
      const selection=which==="import"?[]:chosen(refs,view.rows,4,true);
      if(which==="run"&&(!role||!input.trim()||(roleNeedsModel(role)&&!model)))throw Error("Choose a role, a local model where required, and one bounded request.");
      if(which==="run"&&utf8.encode(input.trim()).length>(role.startsWith("foundry:")?8192:1500))throw Error("This request exceeds the fixed UTF-8 byte budget.");
      setPreview({which,id:view.id,head:view.head,refs:selection,role,model:roleNeedsModel(role)?model:"",input:input.trim(),digest:digest.trim().toLowerCase()});
      setNotice("Review the exact request or transfer below before confirming.");
    }catch(err){setNotice(err.message);}
  };
  const confirm=()=>run("Submitting the explicitly reviewed request…",async()=>{
    const p=preview;
    if(!p||p.id!==view.id||p.head!==view.head)throw Error("Session changed. Preview the request again.");
    setPreview(null);
    const base={id:p.id,head:p.head};
    if(p.which==="packet"){
      const result=await invoke("native_round_packet",{...base,refs:p.refs});
      if(!result){setNotice("Packet save canceled.");return;}
      let refreshHint="";
      try{show(await invoke("native_round_open",{id:p.id}));}catch{refreshHint=" Reload the session before importing.";}
      setNotice("Packet saved locally. Nothing transmitted. Retain digest separately: "+result.sha256+refreshHint);return;
    }
    if(p.which==="import"){
      const result=await invoke("native_round_import",{...base,digest:p.digest});
      if(result){show(result);setDigest("");setNotice("Imported source retained as an unsigned contribution. No authority granted.");}
      else setNotice("Import canceled.");
      return;
    }
    const jobId=crypto.randomUUID();setJob(jobId);
    try{
      const res=await invoke("native_round_run",{...base,jobId,role:p.role,model:p.model,input:p.input,refs:p.refs});
      if(res?.result)show(res.result);
      if(res?.error||!res?.result||res?.job_receipt?.outcome!=="succeeded")throw Error([res?.error,res?.job_receipt?.outcome].filter(Boolean).join(" • ")||"No recorded result. Reload before deciding whether to retry.");
      setNotice("Contribution recorded with its runtime provenance. No additional turn was started.");
    }finally{setJob(null);}
  });
  function roleNeedsModel(r){return r==="monday"||r.startsWith("ori:");}
  const probe=()=>run("Probing only local participant interfaces…",async()=>{
    const current=await invoke("native_round_probe");
    if(!current||typeof current!=="object")throw Error("No local capability observations received.");
    setObserved(current);setPreview(null);
    if(role.startsWith("ori:")){const tags=Array.isArray(current.ollama)?current.ollama:[];setModels(tags);setModel(old=>tags.includes(old)?old:tags[0]??"");}
    if(role==="monday"){const tags=Array.isArray(current.monday)?current.monday:[];setModel(old=>tags.includes(old)?old:tags[0]??"");}
    setNotice("Local status sampled. An advertised tag does not prove a complete turn or independent model weights.");
  });
  const findModels=()=>run("Reading the fixed local model inventory…",async()=>{
    const current=await invoke("native_models");
    if(!Array.isArray(current))throw Error("No confirmed model inventory.");
    setModels(current);setModel(old=>current.includes(old)?old:current[0]??"");setPreview(null);
    setNotice(current.length?"Existing local model tags observed; no inference run.":"No eligible local model observed.");
  });
  const cancel=async()=>{
    if(!job)return;
    try{await invoke("native_job_cancel",{jobId:job});setNotice("Cancellation requested. Actual runtime outcome may remain unconfirmed.");}
    catch(err){setNotice(String(err));}
  };
  const pending=typeof view?.pending==="number"?view.pending:view?.pending?.seq??view?.pending?.turn;
  const rows=view?.rows.slice().reverse()??[],max=Math.max(0,Math.ceil(rows.length/LIMIT)-1),shown=Math.min(page,max);
  const participants=(view?.people??[]).filter(p=>typeof p.id==="string"&&isRole(p.id));
  function change(set){return e=>{set(e.target.value);setPreview(null);};}
  return <section className="tt-panel tt-table-room" aria-label="Round Table">
    <header className="tt-panel-head"><small>PRIVATE NATIVE OFFICE · REVIEW ONLY</small><h3>Round Table</h3></header>
    <p>Keep a shared intent, track disagreements, and request one bounded collaborator turn at a time. No tool grants, repository writes, cloud sync, or automatic retries.</p>
    <p role="status" aria-live="polite">{notice}</p>
    <button type="button" onClick={click(refresh)} disabled={busy}>Load saved sessions</button>
    {sessions&&<><h4>Saved sessions</h4>{sessions.length?<ul>{sessions.map(s=><li key={s.id}><button type="button" onClick={click(()=>open(s.id))} disabled={busy}>{s.title}</button></li>)}</ul>:<p>No saved sessions.</p>}</>}
    <fieldset disabled={busy}><legend>New session and shared intent</legend>
      <label>Session title <input value={title} onChange={change(setTitle)} maxLength={96}/></label>
      <label>Shared objective <textarea value={objective} onChange={change(setObjective)} maxLength={1500}/></label>
      <button type="button" disabled={!title.trim()||!objective.trim()} onClick={click(create)}>Create local session</button>
    </fieldset>
    {view&&<>
      <h4>{view.title}</h4><p>{view.objective}</p>
      <p>Session <code>{view.id}</code> · Head <code>{view.head}</code> · Remaining turns: {view.remaining}</p>
      <button type="button" onClick={click(()=>open(view.id))} disabled={busy}>Reload and replay</button>
      {inbox&&linked&&view.id===assignment.id&&<section className="round-task">
        <h4>Desk {assignment.desk} · {assignment.worker}</h4>
        <p>Request separate turns from two ORI roles. Record a human review citing their finished event numbers. Both must report a normal stop. Roles may share a model. A review adds no permissions.</p>
        <AttachEvidence key={view.head} inbox={inbox} link={assignment}
          action={{kind:"review",roundHead:view.head}}
          disabled={busy||pending!=null||view.rows.at(-1)?.event?.kind!=="review"||!!view.openDisagreements?.length}>
          Link human review to task
        </AttachEvidence>
      </section>}
      <h4>Participant status</h4>
      <button type="button" onClick={click(probe)} disabled={busy}>Probe local participant availability</button>
      {observed&&<dl><dt>Paired Monday Local</dt><dd>{Array.isArray(observed.monday)?(observed.monday.join(", ")||"No eligible advertised models"):"Not confirmed"}</dd>
        <dt>Local Ollama</dt><dd>{Array.isArray(observed.ollama)?(observed.ollama.join(", ")||"No eligible advertised models"):"Not confirmed"}</dd>
        <dt>Foundry package</dt><dd>{key(observed.foundry)||"Not confirmed"}</dd></dl>}
      <ul>{(view.people??[]).map(p=><li key={p.id}><strong>{p.label??p.id}</strong> · {key(p.kind)} · {key(p.status)}{p.capabilities?.length?<> · {Array.isArray(p.capabilities)?p.capabilities.map(key).join(", "):key(p.capabilities)}</>:null}</li>)}</ul>
      {pending!=null&&<section aria-label="Unresolved turn"><p>Turn #{pending} has no recorded result. Do not assume it ran or stopped. Reload after interruption; never retry automatically.</p>
        <p><label><input type="checkbox" checked={preview?.which==="interrupt"} onChange={e=>{if(pick(e))setPreview(e.target.checked?{which:"interrupt",id:view.id,head:view.head,turn:pending}:null);}} disabled={busy}/> I reviewed the unresolved reservation and want to record it as interrupted.</label></p>
        <button type="button" disabled={busy||preview?.which!=="interrupt"} onClick={click(()=>run("Recording interruption without retry…",async()=>{
          if(preview?.head!==view.head||preview.turn!==pending)throw Error("Session has changed; reload first.");
          show(await invoke("native_round_apply",{id:view.id,head:view.head,action:{kind:"interrupt",turn:pending}}));
          setNotice("Interruption recorded. No work was repeated.");
        }))}>Mark interrupted, do not retry</button>
      </section>}
      <h4>Discussion and session replay</h4>
      <p>{view.openDisagreements?.length?"Unresolved disagreements: "+view.openDisagreements.map(n=>"#"+n).join(", ")+". Record an explicit review referencing a disagreement to resolve or defer it.":"No unresolved disagreements are recorded."}</p>
      {rows.length===0?<p>No recorded turns or decisions.</p>:<ol>{rows.slice(shown*LIMIT,(shown+1)*LIMIT).map(row=><li key={row.seq}><strong>#{row.seq} · {key(row.event?.kind??"event")}</strong>
        {row.event?.contribution&&<span> · {view.rows.find(r=>r.seq===row.event.turn)?.event?.role}</span>}{eventText(row)&&<p>{eventText(row)}</p>}
        {row.event?.contribution&&<p>Origin: {key(row.event.contribution.origin)} · {row.event.contribution.model??"model not reported"} · {key(row.event.contribution.completion??"completion unconfirmed")}</p>}
        {row.event?.reply&&<p>Unsigned attribution: {row.event.reply.author}; identity unverified.</p>}
        <details><summary>Evidence, attribution and decision details</summary><p>Event hash <code>{row.head}</code></p><pre>{JSON.stringify(row.event,null,2)}</pre></details></li>)}</ol>}
      {max>0&&<nav aria-label="Replay pages"><button type="button" onClick={()=>setPage(shown-1)} disabled={shown===0}>Newer</button> Page {shown+1} of {max+1} <button type="button" onClick={()=>setPage(shown+1)} disabled={shown===max}>Older</button></nav>}
      <fieldset disabled={busy}><legend>Selected evidence references</legend>
        <label>Event numbers, comma separated <input value={refs} onChange={change(setRefs)} maxLength={120}/></label>
        <p>Blank shares no discussion events. A participant request or export accepts up to four narrative references. References for a review or plan do not grant permission to execute it.</p>
      </fieldset>
      <fieldset disabled={busy}><legend>Human discussion, disagreement and review</legend>
        <label>Record type <select value={mode} onChange={change(setMode)}>{kinds.map(([id,label])=><option value={id} key={id}>{label}</option>)}</select></label>
        {mode==="review"&&<label>Review decision <select value={decision} onChange={change(setDecision)}><option value="defer">Defer</option><option value="accept">Accept for planning only</option><option value="decline">Decline</option></select></label>}
        {mode!=="plan"&&<label>Record text <textarea value={text} onChange={change(setText)} maxLength={2000}/></label>}
        <button type="button" onClick={click(apply)} disabled={mode!=="plan"&&!text.trim()}>Append human record</button>
      </fieldset>
      <fieldset disabled={busy}><legend>One bounded participant turn</legend>
        <label>Participant route <select value={role} onChange={e=>{change(setRole)(e);setModel("");}}><option value="">Choose one</option>{participants.map(p=><option key={p.id} value={p.id}>{p.label??p.id}</option>)}</select></label>
        {role.startsWith("ori:")&&<><button type="button" onClick={click(findModels)}>Check local Ollama tags</button><label>Observed model <select value={model} onChange={change(setModel)}><option value="">Choose one</option>{models.map(m=><option key={m}>{m}</option>)}</select></label></>}
        {role==="monday"&&<label>Paired Monday model <select value={model} onChange={change(setModel)}><option value="">Choose one</option>{(Array.isArray(observed?.monday)?observed.monday:[]).map(m=><option key={m}>{m}</option>)}</select></label>}
        {role.startsWith("foundry:")&&<p>Use the exact original Specialist Candidate JSON for this role. Review the brief; no shell commands or paths are accepted.</p>}
        <label>Bounded request or Foundry JSON <textarea value={input} onChange={change(setInput)} maxLength={role.startsWith("foundry:")?8192:1500}/></label>
        <button type="button" onClick={click(()=>staged("run"))} disabled={pending!=null||view.remaining===0||!role||!input.trim()}>Preview participant turn</button>
      </fieldset>
      {job&&<button type="button" onClick={click(cancel)}>Request cancellation</button>}
      <fieldset disabled={busy}><legend>Explicit portable handoff</legend>
        <p>No direct Relay connection is configured. Export only information you intend to share, and verify a reply digest obtained separately. Packets are unsigned and carry no authority.</p>
        <button type="button" onClick={click(()=>staged("packet"))}>Preview packet export</button>
        <label>Separately supplied reply SHA-256 <input value={digest} onChange={change(setDigest)} maxLength={64}/></label>
        <button type="button" onClick={click(()=>staged("import"))} disabled={!/^[a-f\d]{64}$/i.test(digest.trim())}>Preview reply import</button>
      </fieldset>
      {preview&&preview.which!=="interrupt"&&<section aria-label="Proposed local action">
        <h4>{preview.which==="run"?"Confirm this participant turn":preview.which==="packet"?"Confirm export to a local file":"Confirm unsigned reply import"}</h4>
        <p>Session head <code>{preview.head}</code> · Selected event references: {preview.refs.join(", ")||"none"}</p>
        {preview.which!=="import"&&(preview.which==="run"&&preview.role.startsWith("foundry:")?
          <p>Only the candidate JSON goes to the Foundry worker. Selected references remain attached to the local handoff record.</p>:
          <><p>Shared objective included: {view.objective}</p><p>Only the selected narrative excerpts travel. Raw artifacts, private ORI memory and other discussion are excluded.</p>
          {preview.refs.map(n=>{const row=view.rows.find(x=>x.seq===n);return <details key={n}><summary>Review selected excerpt #{n}</summary><pre>{excerpt(row)}</pre></details>;})}</>)}
        {preview.which==="run"&&<><p>{preview.role}{preview.model?" with "+preview.model:""}</p><pre>{preview.input}</pre></>}
        {preview.which==="import"&&<p>Expected digest: <code>{preview.digest}</code></p>}
        <button type="button" disabled={busy} onClick={click(confirm)}>Confirm explicitly</button>
        <button type="button" disabled={busy} onClick={click(()=>setPreview(null))}>Discard preview</button>
      </section>}
    </>}
  </section>;
}
