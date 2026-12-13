import {followup} from "./implementation.mjs";
import {Save} from "./mission.jsx";
import React,{useState} from "react";
import {invoke} from "@tauri-apps/api/core";
import "./worktree.css";
function Followup({row,context}){
  const [desk,choose]=useState(0);
  const [head,setHead]=useState(null);
  const {inbox,profiles,task}=context;
  const plan=followup(row,task);
  if(!plan)return null;
  const options=profiles.map((p,i)=>({p,n:i+1})).filter(({n})=>plan.repair||n!==task.desk);
  const selected=options.find(x=>x.n===desk);
  return <section className="wt-next" aria-label="Implementation follow-up">
    <h4>{plan.repair?"Request a repair":"Request peer verification"}</h4>
    <p>{plan.repair?"Choose a desk to investigate the failed checks.":"Choose another desk. Check model independence separately."} Only the brief below will be shared.</p>
    <label>Destination desk <select value={desk} disabled={inbox.busy} onChange={e=>{
      choose(Number(e.target.value));setHead(inbox.board?.head);
    }}>
      <option value={0}>Select a desk…</option>
      {options.map(({n,p})=><option key={n} value={n}>{n} · {p.name} · {p.role}</option>)}
    </select></label>
    {selected&&<><pre>{plan.brief}</pre>
      {head!==inbox.board?.head?<p role="alert">Inbox changed. Recheck saved worktrees.</p>:
        <Save key={desk} inbox={inbox} profile={selected.p} desk={desk} brief={plan.brief}/>}
    </>}
  </section>;
}

function scoped(p){
  return /^[a-f0-9]{64}$/.test(p?.digest)&&p.manifest?.schema==="phimada.first-worktree.v1"&&
    p.manifest.policy==="one_file_private_copy_no_execution"&&
    p.manifest.approval==="operator_checkbox_and_native_confirmation"&&p.manifest.outputRoot==="worktrees-v1"&&
    p.manifest.maxFiles===1&&p.manifest.maxFileBytes===65536&&p.manifest.maxRuns===32&&p.manifest.budgetMs===5000&&
    ["network","credentials","shell","checkoutWrite","projectTests"].every(k=>p.manifest[k]===false);
}
function Receipt({row,context}){
  const {digest,manifest:m,report:r}=row;
  const titles={improved:"Proposal passed · original failed",already_passed:"Both versions passed",failed:"Proposal failed"};
  if(row.state!=="verified"||!scoped(row)||r?.manifestSha!==digest||r.authority!=="none"||!Object.hasOwn(titles,r.outcome))
    return <p className="wt-alert" role="alert">{row.state==="incomplete"?"Incomplete run":"Unverified evidence"} · {digest}. Preserve the folder for review.</p>;
  const check=(key,label,value)=>r.after[key]!==null&&<tr>
    <th scope="row">{label} {value&&<code>{value}</code>}</th>
    {[r.before,r.after].map((v,i)=><td key={i} data-ok={v[key]===true}>{v[key]===true?"Pass":"Fail"}</td>)}
  </tr>;
  return <article className="wt-receipt" aria-label="Private worktree result">
    <small>DESK {String(m.desk).padStart(2,"0")} · {m.repo.split("/").at(-1)} / {m.file}</small>
    <h4>{titles[r.outcome]}</h4>
    <table><thead><tr><th>Check</th><th>Original</th><th>Proposal</th></tr></thead><tbody>
      {check("required","Contains",m.required)}
      {check("forbiddenAbsent","Excludes",m.forbidden)}
      {check("jsonObject","Valid JSON object")}
    </tbody></table>
    <p>Recorded approval · operator checkbox and native confirmation for this private copy only.</p>
    <p>Private copy verified. Your checkout is unchanged. Project tests did not run.</p>
    <details><summary>Evidence · {digest.slice(0,12)}</summary>
      <p>Under the Office profile, open <code>worktrees-v1\{digest}</code>. Preserve the entire folder.</p>
      <p>Original SHA-256 <code>{m.original}</code></p>
      <p>Proposal SHA-256 <code>{m.proposed}</code></p>
      <p>Private Git baseline <code>{r.gitHead}</code></p>
      <p>Source HEAD <code>{m.head}</code></p>
      <p>Approved {new Date(r.approvedMs).toLocaleString()}</p>
      <p>Task <code>{m.taskId}</code></p>
    </details>
    {context&&<Followup row={row} context={context}/>}
  </article>;
}

export function RunHistory({taskId,context}){
  const [rows,setRows]=useState(null),[busy,setBusy]=useState(false),[error,setError]=useState("");
  async function read(e){
    if(!e.nativeEvent.isTrusted||busy)return;
    setBusy(true);setError("");setRows(null);
    try{
      const all=await invoke("native_worktree_history");
      // Unverified records have no trusted task binding. Always surface them.
      setRows(all.filter(r=>!taskId||r.state!=="verified"||r.manifest?.taskId===taskId));
    }catch(err){setError(String(err));}finally{setBusy(false);}
  }
  return <section className="wt-history">
    <button type="button" disabled={busy} onClick={read}>{busy?"Rechecking…":"Recheck saved worktrees"}</button>
    {rows&&<button type="button" onClick={()=>setRows(null)}>Hide results</button>}
    {error&&<p role="alert">{error}</p>}
    {rows?.length===0&&<p role="status">No saved worktrees{taskId?" for this task":""}.</p>}
    {rows?.map(row=><Receipt context={context} key={row.digest} row={row}/>)}
  </section>;
}

export function WorktreeCheck({selectionId,task,review,draft}){
  const [required,setRequired]=useState(""),[forbidden,setForbidden]=useState("");
  const [plan,setPlan]=useState(null),[approved,setApproved]=useState(false),[busy,setBusy]=useState(false);
  const [result,setResult]=useState(null),[notice,setNotice]=useState("");
  function clear(){setPlan(null);setApproved(false);setNotice("");setResult(null);}
  async function prepare(e){
    if(!e.nativeEvent.isTrusted||busy)return;
    clear();setBusy(true);
    const {head,file,original,proposed,ending}=review;
    const proposal={selectionId,taskId:task.id,head,file,original,proposed,required,forbidden,
      draft:ending==="CRLF"?draft.replaceAll("\n","\r\n"):draft};
    try{
      const p=await invoke("native_prepare_worktree",{proposal});
      if(!scoped(p)||p.manifest.desk!==Number(task.desk)||
        ["taskId","head","file","original","proposed","required","forbidden"].some(k=>p.manifest[k]!==proposal[k]))
        throw Error("The plan differs from the selected comparison.");
      setPlan(p);
    }catch(err){setNotice(String(err));}finally{setBusy(false);}
  }
  async function run(e){
    if(!e.nativeEvent.isTrusted||busy||!plan||!approved)return;
    clear();setBusy(true);
    try{
      const row=await invoke("native_run_worktree",{digest:plan.digest});
      if(!row)setNotice("Cancelled. No worktree created.");
      else if(row.digest!==plan.digest)throw Error("Unexpected plan digest.");
      else setResult(row);
    }catch(err){setNotice(String(err)+" Recheck saved worktrees before trying again.");}
    finally{setBusy(false);}
  }
  return <section className="wt-panel" aria-label="Check in a private worktree">
    <small>DESK {task.desk} · {task.worker} &nbsp; / &nbsp; LOCAL ONLY</small>
    <h4>Check in a private worktree</h4>
    <p>Compare both versions using exact, case-sensitive text.{review.file==="package.json"?" Both versions also need to parse as JSON objects.":""} No scripts or models run.</p>
    <div className="wt-fields">
      <label>Must contain<input disabled={busy} maxLength={128} placeholder="Required text" value={required} onChange={e=>{clear();setRequired(e.target.value);}}/></label>
      <label>Must exclude (optional)<input disabled={busy} maxLength={128} placeholder="Text to remove" value={forbidden} onChange={e=>{clear();setForbidden(e.target.value);}}/></label>
    </div>
    {!plan&&!result&&<button type="button" disabled={busy||!required.trim()} onClick={prepare}>Review check plan</button>}
    {plan&&<div className="wt-plan">
      <strong>{plan.manifest.repo} / {review.file}</strong>
      <p>One private Git snapshot of the original with the proposal unstaged. Both versions and checks stay in plaintext on this PC. No checkout writes or uploads.</p>
      <p>Plan SHA-256 <code>{plan.digest}</code></p>
      <p>Expires at {new Date(plan.manifest.expiresMs).toLocaleTimeString()} · 5-second check budget · 32 runs per profile</p>
      <label><input type="checkbox" checked={approved} onChange={e=>setApproved(e.nativeEvent.isTrusted&&e.target.checked)}/> I reviewed the diff and approve saving this private copy and its checks.</label>
      <button type="button" disabled={busy||!approved} onClick={run}>Confirm checks in Windows</button>
    </div>}
    {busy&&<p role="status">Waiting for the local office…</p>}
    {notice&&<p role="status">{notice}</p>}
    {result&&<Receipt row={result}/>}
  </section>;
}
