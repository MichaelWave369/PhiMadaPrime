import {Coordination} from "./coordination.jsx";
import {kind,trace,correction} from "./peer-review.mjs";
import React,{useState,useRef} from "react";
import {invoke} from "@tauri-apps/api/core";
import {AgentFigure} from "./office-team.jsx";
import {jobs,briefs,bytes,inspect,relay,sourceReply,ladder} from "./mission.mjs";
import "./mission.css";

const num=n=>String(n).padStart(2,"0");
const trusted=fn=>e=>{if(e.nativeEvent.isTrusted)fn();};
export function Save({inbox,desk,profile,brief,allowed=true}){
  const [saved,set]=useState(false);
  const duplicate=inbox.tasks.some(t=>t.brief===brief);
  async function save(){
    const board=await inbox.update(crypto.randomUUID(),{kind:"assign",desk,worker:profile.name,role:profile.role,brief});
    if(board)set(true);
  }
  return <div><p>Desk {num(desk)} · {profile.name} · {profile.role} · {bytes(brief)} bytes</p>
    <button className="gold" disabled={saved||duplicate||inbox.busy||!allowed||!inbox.board||!!inbox.error}
      onClick={trusted(save)}>{saved?"Saved to inbox":duplicate?"Already assigned":"Save reviewed brief"}</button>
    <p>Saving queues one local task. Model execution requires a separate approval.</p></div>;
}
export function Mission({inbox,profiles,visit,simulate,hidden,qualify,aptitude}){
  const [i,pick]=useState(0),[report,set]=useState(null),[busy,lock]=useState(false),[error,warn]=useState("");
  const current=report?.head===inbox.board?.head?report:null;
  async function check(){
    lock(true);set(null);warn("");
    try{
      const sessions=await invoke("dream_sessions");
      const board=await inbox.reload();
      if(!board)throw Error("Reload the inbox before checking capacity.");
      set({...inspect(board,sessions),head:board.head});
    }catch(e){warn(String(e));}finally{lock(false);}
  }
  return <section hidden={hidden} className="mission" aria-label="Mission preparation">
    <small>PROJECT 001　 /　 FIRST ASSIGNMENT</small><h2>Operation Hot Path</h2>
    <p>Four shifts · 12 proposed specialties · Your saved names and roles stay unchanged. Preview only until you save a brief.</p>
    <button disabled={busy||inbox.busy} onClick={trusted(simulate)}>Open dress rehearsal</button> <small>Synthetic only · no live calls</small>
    <div><button disabled={busy||inbox.busy} onClick={trusted(qualify)}>Open First Breath</button> <small>Local tests · separate approval required</small></div>
    <div><button disabled={busy||inbox.busy} onClick={trusted(aptitude)}>Open Aptitude</button> <small>Specialty tests · blind scoring</small></div>
    <Coordination inbox={inbox} profiles={profiles} visit={visit}/>
    <button disabled={busy||inbox.busy} onClick={trusted(check)}>Check local capacity</button>
    <p role="status">{error||(busy?"Reading local records…":current?
      (current.space?"Storage slots available":"Insufficient slots")+" · Remaining after planned work: "+
      current.gaps[0]+" tasks / "+current.gaps[1]+" inbox events / "+current.gaps[2]+" Dream requests. This checks record limits only.":
      "Check inbox and Dream Desk limits before saving. No model calls.")}</p>
    <nav>{["Feasibility","Compute","Memory & models","Integration"].map((label,g)=>
      <button key={g} aria-pressed={Math.floor(i/3)===g} onClick={()=>pick(g*3)}>{g+1} · {label}</button>)}</nav>
    <div className="mission-team">{jobs.map(([title],n)=>Math.floor(n/3)===Math.floor(i/3)&&
      <button key={n} aria-pressed={i===n} onClick={()=>pick(n)}>
        <AgentFigure index={n}/><span>Desk {num(n+1)} · {profiles[n].name}<strong>{title}</strong>
        <small>{current?.states[n]??"Unchecked"}</small></span></button>)}</div>
    <pre>{briefs[i]}</pre>
    <Save key={i} inbox={inbox} desk={i+1} profile={profiles[i]} brief={briefs[i]}
      allowed={current?.space===true&&current.states[i]==="Unassigned"}/>
    <details><summary>Project ladder</summary><ol start="0">{ladder.map(s=><li key={s}>{s}</li>)}</ol></details>
  </section>;
}

export function Handoff({task,record,inbox,profiles}){
  const [source,set]=useState(null),[error,warn]=useState(""),[to,pick]=useState(0);
  const [excerpt,quote]=useState(""),[question,ask]=useState(""),[draft,stage]=useState(null);
  const box=useRef(null);
  async function open(){
    warn("");
    try{set(sourceReply(record,task,await invoke("dream_recover",{jobId:record.jobId})));}
    catch(e){warn(String(e));}
  }
  function review(){
    warn("");
    try{stage(relay(task,record,source,excerpt,question,to));}catch(e){warn(String(e));}
  }
  return <div className="handoff">
    {!source?<button onClick={trusted(open)}>Prepare peer handoff</button>:draft?
      <><pre>{draft}</pre><Save inbox={inbox} desk={to} profile={profiles[to-1]} brief={draft}/>
        <button onClick={()=>stage(null)}>Edit handoff</button></>:
      <><p>Highlight only the passage you want another desk to review. Check for private details.</p>
        <textarea aria-label="Source reply" ref={box} readOnly value={source} rows={6}/>
        <button onClick={()=>{const b=box.current;quote(source.slice(b.selectionStart,b.selectionEnd));}}>Use selected text</button>
        {excerpt&&<pre>{excerpt}</pre>}
        <select aria-label="Receiving desk" value={to} onChange={e=>pick(+e.target.value)}>
          <option value={0}>Choose another desk</option>
          {profiles.map((p,i)=>i+1!==task.desk&&<option key={i} value={i+1}>{num(i+1)} · {p.name} · {p.role}</option>)}
        </select>
        <textarea aria-label="Review question" placeholder="What should the next desk check?" value={question} maxLength={600} onChange={e=>ask(e.target.value)}/>
        <button onClick={trusted(review)}>Preview handoff</button></>}
    {error&&<p role="alert">{error}</p>}
  </div>;
}

export function PeerReview({task,record,inbox,profiles}){
  const [chain,set]=useState(null),[error,warn]=useState(""),[busy,lock]=useState(false);
  const [excerpt,quote]=useState(""),[question,ask]=useState(""),[draft,stage]=useState("");
  const box=useRef(null);
  if(!kind(task)||task.stage==="held")return null;
  async function open(){
    lock(true);warn("");set(null);stage("");ask("");quote("");
    try{
      const board=await inbox.reload();
      if(!board)throw Error("Refresh the inbox.");
      const fresh=board.tasks.find(t=>t.id===task.id);
      if(!fresh||fresh.brief!==task.brief)throw Error("Task changed.");
      const result=await trace(board.tasks,fresh,record,jobId=>invoke("dream_recover",{jobId}));
      set({...result,head:board.head});
    }catch{warn("Could not verify the review chain. Check task status and fingerprints. Review and revision replies require fresh sessions without custom instructions.");}
    finally{lock(false);}
  }
  function preview(){
    warn("");
    try{stage(correction(chain,excerpt,question));}catch(e){warn(String(e));}
  }
  if(!chain||chain.head!==inbox.board?.head)return <div className="handoff">
    <button disabled={busy||inbox.busy} onClick={trusted(open)}>{busy?"Checking records…":kind(task)==="review"?"Inspect peer review":"Compare revision"}</button>
    {chain&&<p role="status">Inbox changed. Check the records again.</p>}
    {error&&<p role="alert">{error}</p>}
  </div>;
  const {source,reviewer,revised}=chain;
  const profile=profiles[source.task.desk-1];
  return <section className="handoff peer-check" aria-label="Review chain">
    <button onClick={()=>set(null)}>Close comparison</button>
    <h3>{revised?"Revision comparison":"Peer review"}</h3>
    <p>{source.digest===reviewer.digest?"Same model fingerprint · separate desks":"Different model fingerprints"} · Fresh reviewer context. Independence and accuracy require human review.</p>
    {[source,reviewer,revised].filter(Boolean).map((item,i)=><div key={item.record.jobId}>
      <strong>{["Original passage","Reviewer","Revision"][i]} · Desk {item.task.desk} · {item.task.worker}</strong>
      <details><summary>{item.model} · evidence</summary>
        <p>Model {item.digest}</p><p>Job {item.record.jobId}</p><p>Receipt {item.record.digest}</p>
      </details>
      {i===1&&<p>Review question · {chain.question}</p>}
      {i===2&&<p>Correction request · {chain.instruction}</p>}
      {i===1&&!revised?<textarea ref={box} aria-label="Reviewer reply" readOnly rows={5} value={item.text}/>:
        <pre>{i===0?chain.quote:i===1?chain.critique:item.text}</pre>}
    </div>)}
    {revised?<p>No decision recorded. Compare the claims and tests before accepting any change.</p>:draft?
      <><h4>Exact brief for the original desk</h4><pre>{draft}</pre>
        <Save inbox={inbox} desk={source.task.desk} profile={profile} brief={draft}/>
        <button onClick={()=>stage("")}>Edit request</button></>:
      <><button onClick={()=>{const b=box.current;quote(reviewer.text.slice(b.selectionStart,b.selectionEnd));warn("");}}>Use highlighted critique</button>
        {excerpt&&<pre>{excerpt}</pre>}
        <p>Return to desk {source.task.desk} · {profile.name} · {profile.role}. Only the original passage, selected critique, references and your question will be included.</p>
        <textarea aria-label="Correction request" placeholder="What should the original desk reconsider?" maxLength={600} value={question} onChange={e=>ask(e.target.value)}/>
        <button onClick={trusted(preview)}>Preview correction</button></>}
    {error&&<p role="alert">{error}</p>}
  </section>;
}
