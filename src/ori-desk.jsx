import React,{useEffect,useRef,useState} from "react";
import {invoke} from "@tauri-apps/api/core";
import {nativeOffice} from "./native-planning.jsx";

const EMPTY={source:"",lineage:"",subject:"",asOf:"",value:"",report:"",refs:"",candidate:"",prior:"",observation:"",reason:""};
const PAGE_SIZE=12;
const MODES=[["observe","Record observation"],["hypothesize","Propose interpretation"],["promote","Review for promotion"],["reconsolidate","Revise interpretation"],["quarantine","Quarantine an observation"],["release","Release a quarantined observation"]];
const trusted=e=>e.nativeEvent?.isTrusted===true;
const isDigest=s=>/^[a-f0-9]{64}$/i.test(s);
const pretty=value=>JSON.stringify(value,null,2);
function timeLabel(at){
  if(!Number.isInteger(at))return at;
  const date=new Date(at*1000);
  return Number.isNaN(date.valueOf())?`Observed clock value ${at}`:date.toISOString();
}
function sequence(token){
  const seq=Number(token);
  if(!/^[1-9][0-9]*$/.test(token)||!Number.isSafeInteger(seq))throw Error("Use positive whole event numbers.");
  return seq;
}
function refs(input,limit){
  const trimmed=input.trim();
  if(!trimmed)return [];
  const values=trimmed.split(/\s*,\s*/).map(sequence);
  if(new Set(values).size!==values.length)throw Error("Each event reference may be selected only once.");
  if(values.length>limit)throw Error(`Choose at most ${limit} event references.`);
  return values.sort((a,b)=>a-b);
}
function validateView(v){
  if(typeof v?.head!=="string"||!Array.isArray(v.rows)||!Array.isArray(v.claims)||!Array.isArray(v.roles))
    throw Error("Unexpected private ORI memory response.");
  return v;
}
function Pages({rows,page,onPage,children,empty,label}){
  const last=Math.max(0,Math.ceil(rows.length/PAGE_SIZE)-1);
  const current=Math.min(last,page);
  if(!rows.length)return <p>{empty}</p>;
  return <>
    {rows.slice(current*PAGE_SIZE,(current+1)*PAGE_SIZE).map(children)}
    {last>0&&<nav aria-label={label}>
      <button type="button" onClick={()=>onPage(current-1)} disabled={current===0}>Previous</button>
      <span> Page {current+1} of {last+1} </span>
      <button type="button" onClick={()=>onPage(current+1)} disabled={current===last}>Next</button>
    </nav>}
  </>;
}

export function OriDesk({focusExperiments=false,onOpenPersonality}){
  const [view,setView]=useState(null),[mode,setMode]=useState("observe"),[draft,setDraft]=useState(EMPTY);
  const [notice,setNotice]=useState("Open local memory to read the current ledger.");
  const [busy,setBusy]=useState(false),[experiments,setExperiments]=useState(null);
  const [backup,setBackup]=useState(null),[digest,setDigest]=useState("");
  const [role,setRole]=useState(""),[models,setModels]=useState([]),[model,setModel]=useState("");
  const [question,setQuestion]=useState(""),[context,setContext]=useState(""),[include,setInclude]=useState(false);
  const [rowPage,setRowPage]=useState(0),[claimPage,setClaimPage]=useState(0),[job,setJob]=useState(null);
  const locked=useRef(false),allowedSubmit=useRef(null),experimentsButton=useRef(null);
  useEffect(()=>{
    if(focusExperiments)experimentsButton.current?.focus();
  },[focusExperiments]);
  // A programmatic button.click() can trigger a trusted *submit* event.
  // Bind submission to the preceding trusted activation of this form's button.
  function guardActivation(e){
    const button=e.target.closest?.('button[type="submit"]');
    if(!button||button.form!==e.currentTarget)return;
    if(!trusted(e)){e.preventDefault();return;}
    const form=e.currentTarget;
    allowedSubmit.current=form;
    setTimeout(()=>{if(allowedSubmit.current===form)allowedSubmit.current=null;},0);
  }
  function takeActivation(e){
    e.preventDefault();
    const allowed=trusted(e)&&allowedSubmit.current===e.currentTarget;
    allowedSubmit.current=null;
    return allowed;
  }
  if(!nativeOffice)return null;
  function display(v){
    const checked=validateView(v);
    setView(checked);setRowPage(0);setClaimPage(0);
    const ids=checked.roles.map(r=>typeof r==="string"?r:r.id);
    setRole(old=>ids.includes(old)?old:ids[0]??"");
  }
  async function perform(progress,fn){
    if(locked.current)return;
    locked.current=true;setBusy(true);setNotice(progress);
    try{await fn();}catch(e){setNotice(e instanceof Error?e.message:String(e));}
    finally{locked.current=false;setBusy(false);}
  }
  function open(){
    return perform("Reading the local ledger…",async()=>{
      display(await invoke("native_ori_view"));
      setNotice("Local ledger loaded. No model was contacted.");
    });
  }
  function edit(event){
    const {name,value}=event.target;
    setDraft(old=>({...old,[name]:value}));
  }
  const textField=(key,title,options={})=><label>{title}
    <input name={key} value={draft[key]} onChange={edit} required={options.required??true}
      maxLength={options.maxLength??120} inputMode={options.inputMode}/>
  </label>;
  const longField=(key,title)=><label>{title}
    <textarea name={key} value={draft[key]} onChange={edit} maxLength={500} required rows={3}/>
  </label>;
  async function apply(e){
    if(!takeActivation(e)||!view||busy)return;
    await perform("Validating and appending to local memory…",async()=>{
      const d=Object.fromEntries(Object.entries(draft).map(([k,v])=>[k,k==="value"||k==="report"?v:v.trim()]));
      const {subject,asOf,value}=d;
      const action=mode==="observe"?{kind:mode,source:d.source,lineage:d.lineage,subject,asOf,value,consent:true,...(d.report.trim()?{report:d.report}:{})}
        :mode==="hypothesize"?{kind:mode,subject,asOf,value,refs:refs(d.refs,32)}
        :mode==="quarantine"||mode==="release"?{kind:mode,observation:sequence(d.observation),reason:d.reason}
        :{kind:mode,candidate:sequence(d.candidate),reason:d.reason,...(mode==="reconsolidate"?{prior:sequence(d.prior)}:{})};
      display(await invoke("native_ori_apply",{expectedHead:view.head,action}));
      setDraft(EMPTY);
      setNotice("Ledger updated. Prior experience remains unchanged.");
    });
  }
  function inventory(){
    return perform("Checking local Ollama inventory…",async()=>{
      const found=await invoke("native_models");
      if(!Array.isArray(found)||found.some(v=>typeof v!=="string"))throw Error("Unexpected local model inventory.");
      setModels(found);setModel(m=>found.includes(m)?m:found[0]??"");
      setNotice(found.length?"Select an observed local model. No inference has run.":"No eligible local Ollama models were observed.");
    });
  }
  async function deliberate(e){
    if(!takeActivation(e)||!view||busy||!role||!model)return;
    await perform("Requesting one perspective from the selected local model…",async()=>{
      const selected=include?refs(context,4):[];
      const jobId=crypto.randomUUID();
      setJob(jobId);
      try{
        const r=await invoke("native_ori_deliberate",{expectedHead:view.head,role,model,question:question.trim(),refs:selected,jobId});
        if(r?.job_receipt){
          if(r.job_receipt.schema!=="phimada.admission.receipt.v1"||r.job_receipt.job_id!==jobId)
            throw Error("Unexpected native deliberation receipt.");
          if(r.job_receipt.outcome!=="succeeded")
            throw Error([r.job_receipt.outcome,r.job_receipt.worker_effect,r.error].filter(Boolean).join(" • ").replaceAll("_"," "));
        }
        if(r?.job_receipt && !r.result)throw Error(r.error??"Provider finished, but no perspective was recorded. Reload the ledger.");
        display(r?.result??r);
        setQuestion("");setContext("");setInclude(false);
        setNotice("Perspective preserved as an unverified proposal. No fact was promoted or action authorized.");
      }finally{setJob(null);}
    });
  }
  const cancel=async e=>{
    if(!trusted(e)||!job)return;
    try{
      const s=await invoke("native_job_cancel",{jobId:job});
      if(s?.active?.job_id===job&&s.active.cancel_requested)setNotice("Cancellation requested. Provider termination is not confirmed.");
    }catch(error){setNotice(String(error));}
  };
  return <section className="tt-panel" aria-labelledby="ori-memory-title">
    <header className="tt-panel-head"><small>NATIVE / PRIVATE / REVIEW ONLY</small><h3 id="ori-memory-title">ORI Memory</h3></header>
    <p>Experience is immutable. Interpretation may evolve. An observation records what a source reported, not whether the report was true.</p>
    <button type="button" disabled={busy} onClick={open}>{view?"Refresh local memory":"Open local memory"}</button>
    <p role="status" aria-live="polite">{notice}</p>
    {view&&<>
      <section aria-labelledby="ori-custody-title">
        <h4 id="ori-custody-title">Ledger custody</h4>
        <p>Current head: <code style={{overflowWrap:"anywhere"}}>{view.head}</code></p>
        <details><summary>Inspect operational self-model</summary><pre style={{whiteSpace:"pre-wrap"}}>{pretty(view.selfModel)}</pre></details>
        <p>Private memory stays in local app storage. An exported backup contains the original text; save it only where you intend.</p>
        <button type="button" disabled={busy} onClick={e=>trusted(e)&&perform("Choose a local backup destination…",async()=>{
          const r=await invoke("native_ori_backup");
          if(!r){setNotice("Backup canceled.");return;}
          setBackup(r);setNotice("Backup written. Keep its SHA-256 separately so a recovery can verify it.");
        })}>Export private backup…</button>
        {backup&&<p>Backup SHA-256: <code style={{overflowWrap:"anywhere"}}>{backup.sha256}</code><br/>
          Backup head: <code style={{overflowWrap:"anywhere"}}>{backup.head}</code></p>}
        <form className="native-planning-form" onClickCapture={guardActivation} onSubmit={e=>{
          if(!takeActivation(e)||view.rows.length||!isDigest(digest.trim()))return;
          perform("Choose a backup to verify and restore…",async()=>{
            const r=await invoke("native_ori_restore",{digest:digest.trim().toLowerCase()});
            if(!r){setNotice("Restore canceled.");return;}
            display(r);setDigest("");setNotice("Backup verified and restored. No permissions were restored.");
          });
        }}>
          <label>Expected backup SHA-256 <input value={digest} onChange={e=>setDigest(e.target.value)}
            maxLength={64} disabled={busy||view.rows.length>0} autoComplete="off"/></label>
          <button type="submit" disabled={busy||view.rows.length>0||!isDigest(digest.trim())}>Verify and restore backup…</button>
          {view.rows.length>0&&<p>Restore is available only into an empty store.</p>}
        </form>
      </section>
      <form className="native-planning-form" onClickCapture={guardActivation} onSubmit={apply} aria-labelledby="ori-intake-title">
        <h4 id="ori-intake-title">Perception and Memory Gate</h4>
        <label>Record type <select value={mode} onChange={e=>{setMode(e.target.value);setDraft(EMPTY);}}>
          {MODES.map(([id,name])=><option key={id} value={id}>{name}</option>)}</select></label>
        {(mode==="observe"||mode==="hypothesize")&&<>
          {mode==="observe"&&<>
            {textField("source","Source ID",{maxLength:96})}{textField("lineage","Original source lineage ID",{maxLength:96})}
            <p>Use lowercase ASCII identifiers. Copies of an original must keep the same lineage ID even if their source IDs differ.</p>
          </>}
          {textField("subject","Subject",{maxLength:96})}{textField("asOf","As-of key",{maxLength:64})}
          <p>Use a lowercase subject identifier and the exact same as-of key for competing reports about the same time. Different keys are separate historical observations.</p>
          {longField("value",mode==="observe"?"Reported value":"Proposed interpretation")}
          {mode==="observe"&&<label>Original source wording (optional)
            <textarea name="report" value={draft.report} onChange={edit} maxLength={1500} rows={2}/>
          </label>}
          {mode==="observe"&&<p>ORI preserves the wording verbatim when provided. Identical or case/spacing-equivalent reports are conservatively treated as one source group.</p>}
          {mode==="hypothesize"&&textField("refs","Supporting event numbers, comma-separated (optional)",{required:false})}
        </>}
        {(mode==="promote"||mode==="reconsolidate")&&<>
          {textField("candidate","Candidate event number",{maxLength:16,inputMode:"numeric"})}
          {mode==="reconsolidate"&&textField("prior","Earlier interpretation event number",{maxLength:16,inputMode:"numeric"})}
          {longField("reason","Review rationale")}
          <p>This requests a guarded review. Neither human review nor model confidence overrides the evidence gate.</p>
        </>}
        {(mode==="quarantine"||mode==="release")&&<>
          {textField("observation","Observation event number",{maxLength:16,inputMode:"numeric"})}
          {longField("reason","Review rationale")}
          <p>Quarantine excludes an observation from promotion evidence without deleting it. Releasing it is a new recorded decision, not automatic fact promotion.</p>
        </>}
        {view.quarantined?.length>0&&<p>Active quarantine: {view.quarantined.map(n=>"#"+n).join(", ")}</p>}
        <button type="submit" disabled={busy}>{mode==="observe"?"Consent and append observation":MODES.find(([id])=>id===mode)?.[1]}</button>
      </form>
      <section aria-labelledby="ori-swarm-title">
        <h4 id="ori-swarm-title">Controlled deliberation</h4>
        <p>One perspective per request. These roles are prompts for a shared local model, not independently trained participants. Outputs are proposals, not fact or authority.</p>
        <button type="button" onClick={inventory} disabled={busy}>Refresh observed local models</button>
        <form className="native-planning-form" onClickCapture={guardActivation} onSubmit={deliberate}>
          <label>Perspective <select value={role} onChange={e=>setRole(e.target.value)}>
            {view.roles.map(r=>{
              const id=typeof r==="string"?r:r.id;
              return <option key={id} value={id}>{typeof r==="string"?r.replaceAll("_"," "):r.label??id}</option>;
            })}
          </select></label>
          <label>Local model <select value={model} onChange={e=>setModel(e.target.value)}>
            {!models.length&&<option value="">No model observed</option>}
            {models.map(m=><option key={m} value={m}>{m}</option>)}</select></label>
          <label>Question for this perspective <textarea rows={3} value={question} maxLength={1000} required
            onChange={e=>setQuestion(e.target.value)}/></label>
          <label style={{display:"block"}}><input type="checkbox" checked={include} onChange={e=>setInclude(e.target.checked)}/>
            Send only the selected ledger entries to this local model</label>
          {include&&<label>Authorized event numbers, comma-separated <input value={context}
            onChange={e=>setContext(e.target.value)} maxLength={120} required/></label>}
          <button type="submit" disabled={busy||!role||!model||!question.trim()}>Request one local perspective</button>
          {job&&<button type="button" onClick={cancel}>Cancel deliberation</button>}
        </form>
      </section>
      <section aria-labelledby="ori-claims-title">
        <h4 id="ori-claims-title">Semantic candidates and conflicts</h4>
        <Pages rows={[...view.claims].reverse()} page={claimPage} onPage={setClaimPage} label="Semantic candidate pages" empty="No interpretations yet.">
          {c=><article key={c.candidate}>
            <strong>#{c.candidate} · {c.subject} · {c.asOf} · {c.state}{c.epistemic&&" · "+c.epistemic}</strong><p>{c.value}</p>
            <p>{c.supersededBy&&<>Superseded by #{c.supersededBy}<br/></>}{c.conflictingRefs?.length>0&&<>Contradicting event numbers: {c.conflictingRefs.join(", ")}<br/></>}{c.reason}{Number.isInteger(c.lineages)?<><br/>Attributed evidence groups: {c.lineages}</>:null}</p>
            <details><summary>Inspect candidate provenance</summary><pre style={{whiteSpace:"pre-wrap"}}>{pretty(c)}</pre></details>
          </article>}
        </Pages>
      </section>
      <section aria-labelledby="ori-ledger-title">
        <h4 id="ori-ledger-title">Append-only experience and decision history</h4>
        <Pages rows={[...view.rows].reverse()} page={rowPage} onPage={setRowPage} label="Ledger event pages" empty="No recorded experience yet.">
          {r=><details key={r.seq}><summary>#{r.seq} · {r.action?.kind} · {timeLabel(r.at)}</summary>
            <pre style={{whiteSpace:"pre-wrap",overflowWrap:"anywhere"}}>{pretty(r)}</pre>
          </details>}
        </Pages>
      </section>
    </>}
    <section aria-labelledby="ori-experiments-title">
      <h4 id="ori-experiments-title">Synthetic experiments</h4>
      <p>Runs only versioned synthetic fixtures. Does not read or write your ledger, run a model, or assign Personality Lab scores.</p>
      <button ref={experimentsButton} type="button" disabled={busy} onClick={()=>perform("Running the isolated ORI experiments…",async()=>{
        const e=await invoke("native_ori_experiments");
        if(!Array.isArray(e))throw Error("Unexpected synthetic experiment results.");
        setExperiments(e);setNotice("Synthetic experiment results received.");
      })}>Run five synthetic experiments</button>
      {onOpenPersonality&&<button type="button" onClick={onOpenPersonality} disabled={busy}>Back to Personality Lab</button>}
      {experiments&&<ul>{experiments.map(x=><li key={x.id}><strong>{x.id}: {x.passed?"PASS":"FAIL"}</strong> · {x.detail}</li>)}</ul>}
    </section>
  </section>;
}
