import {Synthesis} from "./synthesis.jsx";
import {sponsorKey as key} from "./synthesis.mjs";
import React,{useState,useRef,useEffect} from "react";
import {invoke} from "@tauri-apps/api/core";
import {audit,decision,groups,roster} from "./coordination.mjs";

const press=fn=>e=>{if(e.nativeEvent.isTrusted)fn();};
export function Coordination({inbox,profiles,visit}){
  const [report,set]=useState(null),[busy,lock]=useState(false),[error,warn]=useState("");
  const [note,write]=useState(""),[saved,remember]=useState(null);
  const alive=useRef(true);
  useEffect(()=>{alive.current=true;return ()=>{alive.current=false;};},[]);
  const current=report?.head===inbox.board?.head&&!inbox.error?report:null;
  const rows=current?.rows??roster(inbox.tasks);
  const total=rows.filter(r=>r.ready).length;
  async function check(action){
    if(busy)return;
    lock(true);warn("");set(null);remember(null);
    try{
      const board=await inbox.reload();
      const next=await audit(board,jobId=>{
        if(!alive.current)throw Error();
        return invoke("dream_recover",{jobId});
      });
      if(!alive.current)return;
      const latest=await inbox.reload();
      if(!alive.current||latest?.head!==next.head)throw Error("Inbox changed. Check again.");
      set(next);
      if(action){
        if(JSON.stringify(current)!==JSON.stringify(next))throw Error("Evidence changed. Review again.");
        const entry=decision(next,latest.head,action,note);
        localStorage.setItem(key,JSON.stringify(entry));write("");
      }
      remember(JSON.parse(localStorage.getItem(key)||"null"));
    }catch(err){warn(String(err));}finally{lock(false);}
  }
  return <details className="coord">
    <summary>Project board · 12 desks</summary>
    <p>Assess whether one local inference system can support twelve isolated contexts. Each independent proposal needs a cross-desk challenge before synthesis.</p>
    <button disabled={busy||inbox.busy} onClick={press(()=>check())}>{busy?"Checking records…":"Check project evidence"}</button>
    <p>{current?total+" / 12 ready for human review":"Inbox preview · evidence unchecked"} · No execution or project advancement</p>
    {groups.map((name,g)=>{
      const team=rows.slice(3*g,3*g+3);
      return <section key={name}><h3>{g+1} · {name} {current&&" · "+team.filter(r=>r.ready).length+"/3"}</h3>
        {team.map(r=><div className="coord-row" key={r.desk}>
          <div><strong>{r.desk} · {r.worker??profiles[r.desk-1].name}</strong> · {r.title}</div>
          <small>{r.id&&!current?"Check evidence":r.status}</small>
          {r.id&&<button disabled={busy} onClick={press(()=>visit(r.id))}>Open desk {r.desk} task</button>}
          {r.checks.map(c=><details key={c.id}><summary>{c.type} · Desk {c.desk} · {c.status}</summary>
            {c.receipts?.map(x=><p key={x.finish}>Desk {x.desk} · Finish <code>{x.finish}</code> · Model <code>{x.model}</code></p>)}
            <button disabled={busy} onClick={press(()=>visit(c.id))}>Open linked task</button>
          </details>)}
        </div>)}
      </section>;
    })}
    <p>Different model fingerprints establish provenance only. Inspect replies, revisions and disagreements yourself. Earlier reviews cover the original excerpt.</p>
    {current&&<>
      <Synthesis report={current} saved={saved} inbox={inbox} visit={visit}/>
      {saved&&typeof saved.note==="string"&&<p>Last local note · {saved.head===current.head?"matching inbox":"stale inbox"} · {String(saved.action)} · {String(saved.utc)} · {saved.note}</p>}
      <label>Sponsor reason<textarea maxLength={600} value={note} disabled={busy} onChange={e=>write(e.target.value)}/></label>
      <p>Replace the last local note. Approval requires all twelve evidence chains. No task, model call or permission is created.</p>
      {["Hold","Request revisions","Approve synthesis plan"].map((action,i)=><button key={action}
        disabled={busy||inbox.busy||!note.trim()||(i===2&&total!==12)} onClick={press(()=>check(action))}>{action}</button>)}
    </>}
    {error&&<p role="alert">{error}</p>}
  </details>;
}
