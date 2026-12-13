import React,{useRef,useState} from "react";
import {compareSource} from "./source-compare.mjs";
import {WorktreeCheck} from "./worktree.jsx";

function Draft({file,head,source,task,selectionId}){
  const [draft,setDraft]=useState(()=>file.text.replaceAll("\r\n","\n"));
  const [review,setReview]=useState(null),[error,setError]=useState(""),[busy,setBusy]=useState(false);
  const token=useRef(0);
  function edit(value){
    token.current++;setBusy(false);setDraft(value);setReview(null);setError("");
  }
  async function compare(e){
    if(!e.nativeEvent.isTrusted||busy)return;
    const version=++token.current;
    setBusy(true);setError("");setReview(null);
    try{
      const result=await compareSource(head,file,draft);
      if(version===token.current)setReview(result);
    }catch(err){if(version===token.current)setError(String(err.message??err));}
    finally{if(version===token.current)setBusy(false);}
  }
  return <>
    <label>Proposed full file
      <textarea value={draft} rows={7} spellCheck={false} maxLength={65536} onChange={e=>edit(e.target.value)}/>
    </label>
    <button type="button" disabled={busy} onClick={compare}>Preview changes</button>
    <button type="button" onClick={()=>edit(file.text.replaceAll("\r\n","\n"))}>Reset draft</button>
    {typeof source==="string"&&<button type="button" disabled={source.length>65536}
      onClick={()=>edit(source.replaceAll("\r\n","\n"))}>Replace draft with linked reply</button>}
    {typeof source==="string"&&<p>{source.length>65536?"Reply too large for a full draft.":"A reply is untrusted text. Check for prose and Markdown fences."}</p>}
    {error&&<p role="alert">{error}</p>}
    {review&&<section aria-label="Source comparison" className="source-preview">
      <h4>{review.file} · +{review.added} −{review.removed} · {review.ending}</h4>
      <p>Snapshot HEAD <code>{review.head}</code></p>
      <p>Original SHA-256 <code>{review.original}</code></p>
      <p>Proposal SHA-256 <code>{review.proposed}</code></p>
      <div tabIndex={0} role="region" aria-label="Changed lines" className="source-lines">
        {review.lines.map(({old,next,flag,text,noEol},i)=><div key={i} data-op={flag}>
          <span>{old}</span><span>{next}</span><b>{flag}</b><code>{text}{noEol&&<em> ⏎ No final newline</em>}</code>
        </div>)}
      </div>
    </section>}
    {review&&task?.id&&<WorktreeCheck key={task.id} selectionId={selectionId} task={task} review={review} draft={draft}/>}
    {review&&!task?.id&&<p>To check a private copy, open a queued or active inbox task and choose Compare source.</p>}
  </>;
}

export function SourceCompare({project,assignment}){
  const [index,setIndex]=useState(0);
  const file=project.files[index];
  if(!file)return null;
  return <details className="source-compare" open={assignment?.room==="project"?true:undefined}>
    <summary>Compare a proposed source change</summary>
    <p>Edit one snapshot in memory. Previewing runs no checks and saves no files. The comparison covers selected bytes only. Re-select the checkout if files change. Switching files or leaving clears the draft.</p>
    <label>Snapshot file<select value={index} onChange={e=>setIndex(Number(e.target.value))}>
      {project.files.map((f,i)=><option key={f.name} value={i}>{f.name}</option>)}
    </select></label>
    <Draft key={file.name} file={file} head={project.head} source={assignment?.source} task={assignment} selectionId={project.selectionId}/>
  </details>;
}
