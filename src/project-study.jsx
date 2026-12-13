import React,{useState} from "react";
import {invoke} from "@tauri-apps/api/core";
import {RunHistory} from "./worktree.jsx";
import {SourceCompare} from "./source-compare.jsx";
import {WorkforceDesk} from "./workforce-desk.jsx";

export function ProjectStudy({office,initialBody,assignment}){
  const working=office?.enabled===true;
  const [project,setProject]=useState(null),[query,setQuery]=useState("");
  const [notice,setNotice]=useState(""),[busy,setBusy]=useState(false);
  const [identity,setIdentity]=useState(""),[confirmed,setConfirmed]=useState("");
  const [notes,setNotes]=useState(""),[sources,setSources]=useState([]);
  async function inspect(event){
    if(!event.nativeEvent.isTrusted||busy)return;
    setProject(old=>old?{...old,selectionId:null}:old);
    setBusy(true);setNotice("Reading selected working tree…");
    try{
      const next=await invoke("native_project_snapshot");
      if(!next){setNotice("No selection.");return;}
      if(next.authority!=="none"||next.network!==false||next.checkout_write!==false||!Array.isArray(next.files))
        throw Error("Unexpected project snapshot.");
      setProject({...next,revision:office?.revision});
      // Two different checkouts can share a folder name and HEAD.
      setIdentity(next.name);setConfirmed("");setQuery("");setSources([]);setNotes("");
      setNotice(next.files.length+" readable files. Verify repository identity separately. Working files can differ from HEAD.");
    }catch(e){setNotice(String(e));}finally{setBusy(false);}
  }
  const selectionId=working&&project?.revision===office.revision?project?.selectionId:null;
  const matches=[];
  if(project&&query.trim()){
    const term=query.trim().toLowerCase();
    for(const f of project.files)for(const [i,line] of f.text.split("\n").entries()){
      if(matches.length>=40)break;
      const at=line.toLowerCase().indexOf(term);
      if(at!==-1)matches.push({source:f.name+"#L"+(i+1),sha256:f.sha256,excerpt:line.slice(Math.max(0,at-65),at+180)});
    }
  }
  const repo={name:confirmed,full_name:"MichaelWave369/"+confirmed};
  return <section className="tt-panel sovereign-tools" aria-label="Local project">
    <header className="tt-panel-head"><small>{working?"WORKING OFFICE · APPROVAL REQUIRED":"LOCAL FILES · READ ONLY"}</small><h3>Project review</h3></header>
    <p>Select a trusted local Git checkout. The reader checks HEAD and its branch ref, then looks for README.md, Cargo.toml, package.json, pyproject.toml and src/lib.rs, main.rs, index.js or main.py. Limit 64 KiB per file. No Git commands, model calls or uploads.</p>
    {working&&<p>Use a trusted test checkout named for the repository. A task can check a private copy of one file. Creating a new document requires a separate approval and an existing docs folder.</p>}
    {assignment?.id&&<p className="desk-handoff">From desk {assignment.desk} · {assignment.worker}. Choose a local checkout to compare a proposed change. The desk does not select a repository for you.</p>}
    {initialBody&&<p>Dream Desk reply staged as editable text. Confirm your checkout and open repository missions to review it. Leaving this room discards unsaved edits.</p>}
    {working&&project&&!selectionId&&<p>Choose the checkout again to enable a new file approval.</p>}
    <button type="button" disabled={busy} onClick={inspect}>Choose local checkout</button>
    <p role="status">{notice}</p>
    {working&&<RunHistory key={office.revision}/>}
    {project&&<>
      <h4>{project.name} · <code>{project.head}</code></h4>
      {selectionId&&!busy&&<SourceCompare key={selectionId} project={project} assignment={assignment}/>}
      {project.skipped.length>0&&<p>Unreadable, binary or oversized files · {project.skipped.join(", ")}</p>}
      {project.files.map(f=><details key={f.name}><summary>{f.name} · {f.sha256.slice(0,12)}</summary><pre className="native-planning-result">{f.text}</pre></details>)}
      <label>Search selected files<input value={query} maxLength={120} onChange={e=>setQuery(e.target.value)}/></label>
      {query.trim()&&<p>{matches.length} line matches shown, up to 40</p>}
      {matches.map(m=><div key={m.source}><button type="button" disabled={sources.some(s=>s.source===m.source)||sources.length>=10}
        onClick={()=>setSources(old=>[...old,m])}>Cite {m.source}</button> <code>{m.excerpt}</code></div>)}
      <label>Interpretation or hypothesis<textarea value={notes} rows={3} maxLength={2048} onChange={e=>setNotes(e.target.value)}/></label>
      <details><summary>Local research note · {sources.length} citations</summary>
        <pre className="native-planning-result">{JSON.stringify({head:project.head,observations:sources,unverifiedInterpretation:notes},null,2)}</pre>
        <button type="button" onClick={()=>setSources([])}>Clear citations</button>
      </details>
      <p>These excerpts stay in this view until you leave. For a documentation proposal, confirm the owner and repository name. This identity is your assertion.</p>
      <label>MichaelWave369 / <input value={identity} maxLength={100} disabled={Boolean(confirmed)||Boolean(selectionId)} onChange={e=>setIdentity(e.target.value)}/></label>
      <button type="button" disabled={Boolean(confirmed)||(!!selectionId&&identity!==project.name)||!/^[A-Za-z0-9_][A-Za-z0-9_.-]{0,99}$/.test(identity)} onClick={e=>{if(e.nativeEvent.isTrusted)setConfirmed(identity);}}>Confirm repository for local review</button>
      {confirmed&&<WorkforceDesk key={confirmed+project.head} repo={repo} sourceSha={project.head} localSnapshot selectionId={selectionId} initialBody={initialBody}/>}
    </>}
  </section>;
}
