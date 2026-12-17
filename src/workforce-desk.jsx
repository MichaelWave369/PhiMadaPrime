import React,{lazy,Suspense,useRef,useState} from "react";
import {invoke} from "@tauri-apps/api/core";
import {nativeOffice} from "./native-planning.jsx";
import {CreateDocument} from "./working-office.jsx";
import "./workforce-desk.css";
import {localPilotMission} from "./local-workforce-pilot.mjs";

const PDFPhiReturn=import.meta.env.VITE_PUBLIC_PAGES?null:lazy(()=>import("./pdfphi-office-return.jsx"));

const SHA=/^[a-f0-9]{40}$/;
const DIGEST=/^[a-f0-9]{64}$/;
const REPO=/^MichaelWave369\/[A-Za-z0-9_.-]{1,100}$/;
const PATH=/^docs\/(?!con\.|prn\.|aux\.|nul\.|com[1-9]\.|lpt[1-9]\.)[a-z][a-z0-9-]{0,63}\.md$/;
const ZERO="0".repeat(40);
const INITIAL={sourceSha:"",path:"",objective:"",title:"",body:""};
const STATES=["PROPOSED","SCOPED","AUTHORIZED","QUEUED","RUNNING","VERIFYING","REVIEW_READY",
  "CLOSED","BLOCKED","FAILED","CANCELLED","EXPIRED","REVOKED"];
const terminal=new Set(["CLOSED","FAILED","CANCELLED","EXPIRED","REVOKED"]);
const display=s=>String(s??"").replaceAll("_"," ");
const trusted=e=>e.nativeEvent?.isTrusted===true;
const byteLength=s=>new TextEncoder().encode(s).length;
const plain=(s,max,multiline=false)=>!!s.trim()&&s===s.trim()&&byteLength(s)<=max
  &&!/[<>`\[\]]|https?:/i.test(s)&&!s.split("\n").some(line=>line.startsWith("    ")||line.trimStart().startsWith("~~~"))&&!/\p{Cc}/u.test(multiline?s.replaceAll("\n",""):s);
function getRepo(repo) {
  const full=repo?.full_name;
  return !repo?.exampleOnly&&!repo?.archived&&typeof full==="string"&&REPO.test(full)
    &&repo.name===full.split("/")[1]&&![".",".."].includes(repo.name)?full:"";
}
function jsonLiteral(value) {
  return JSON.stringify(value,null,2);
}
function verifyView(value,repo) {
  if(!value||typeof value.id!=="string"||typeof value.head!=="string"||
      !STATES.includes(value.state)||!value.manifest||!Array.isArray(value.events)||
      value.manifest.repo?.toLowerCase()!==repo.toLowerCase())throw Error("Unexpected mission response for this repository desk.");
  return value;
}

export function WorkforceDesk({repo,sourceSha,localSnapshot=false,selectionId,initialBody=""}) {
  const full=getRepo(repo);
  const [view,setView]=useState(null),[missions,setMissions]=useState(null),[opened,setOpened]=useState(false);
  const [draft,setDraft]=useState(()=>localSnapshot?{...INITIAL,sourceSha,body:initialBody}:INITIAL),[notice,setNotice]=useState(""),[armed,setArmed]=useState("");
  const [busy,setBusy]=useState(false),[digest,setDigest]=useState("");
  const lock=useRef(false);
  if(!nativeOffice||!full)return null;

  const fieldsValid=(!localSnapshot||sourceSha===draft.sourceSha)&&SHA.test(draft.sourceSha)&&draft.sourceSha!==ZERO&&PATH.test(draft.path)&&
    plain(draft.title,100)&&plain(draft.objective,600)&&plain(draft.body,3700,true);
  async function perform(fn) {
    if(lock.current)return;
    lock.current=true;setBusy(true);setNotice("");
    try{await fn();}
    catch(e){setNotice(e instanceof Error?e.message:String(e));}
    finally{lock.current=false;setBusy(false);}
  }
  function choose(next) {
    const mission=verifyView(next,full);
    setView(mission);setArmed("");setDigest("");
    setMissions(previous=>[mission,...(previous??[]).filter(p=>p.id!==mission.id)]);
    return mission;
  }
  async function refresh() {
    const all=await invoke("native_workforce_list",{repo:full});
    if(!Array.isArray(all)||all.length>40)throw Error("Unexpected repository-scoped mission list.");
    const checked=all.map(mission=>verifyView(mission,full));
    const matching=localSnapshot?checked.filter(m=>(m.manifest.sourceSha??m.manifest.source_sha)===sourceSha):checked;
    setMissions(matching);setArmed("");
    setView(old=>matching.find(item=>item.id===old?.id)??null);
    setOpened(true);
  }
  function change(e) {
    const {name,value}=e.target;
    setDraft(last=>({...last,[name]:value}));
  }
  async function propose(e) {
    if(!trusted(e)||!fieldsValid)return;
    await perform(async()=>{
      choose(await invoke("native_workforce_propose",{...draft,repo:full}));
      setNotice("Proposal recorded. Nothing has been authorized or run.");
    });
  }
  const pilotDesk=!import.meta.env.VITE_PUBLIC_PAGES&&!localSnapshot&&full==="MichaelWave369/PhiMadaPrime";
  async function preparePilot(e) {
    if(!trusted(e)||!pilotDesk||view)return;
    const mission=localPilotMission(full,draft.sourceSha);
    if(!mission)return;
    await perform(async()=>{
      const stored=verifyView(await invoke("native_workforce_propose",mission),full);
      if(stored.state!=="PROPOSED"||!DIGEST.test(stored.manifestSha)||
        stored.manifestSha!==stored.id||!DIGEST.test(stored.head)||
        (stored.manifest.sourceSha??stored.manifest.source_sha)!==mission.sourceSha||
        stored.manifest.path!==mission.path||stored.manifest.objective!==mission.objective||
        stored.manifest.title!==mission.title||stored.manifest.body!==mission.body)
        throw Error("The recorded mission did not match the fixed pilot. Nothing was authorized.");
      choose(stored);
      const scoped=verifyView(await invoke("native_workforce_action",{
        id:stored.id,head:stored.head,manifestSha:stored.manifestSha,action:"scope"
      }),full);
      if(scoped.id!==stored.id||scoped.manifestSha!==stored.manifestSha||
        JSON.stringify(scoped.manifest)!==JSON.stringify(stored.manifest))
        throw Error("Scope changed while preparing the pilot. Nothing was authorized.");
      choose(scoped);
      setNotice(scoped.state==="SCOPED"?
        "Pilot scope prepared. Review the exact manifest below. Nothing has run.":
        `Recorded mission state: ${display(scoped.state)}. Nothing was authorized by this action.`);
    });
  }
  async function act(e,action) {
    if(!trusted(e)||!view)return;
    if(action==="authorize"&&(!DIGEST.test(view.manifestSha)||view.manifestSha!==armed))return;
    await perform(async()=>{
      const next=choose(await invoke("native_workforce_action",{id:view.id,head:view.head,
        action,manifestSha:view.manifestSha??null}));
      setNotice(action==="authorize"?
        (next.state==="REVIEW_READY"?"Bounded local work and machine verification recorded. Human review is still separate.":"Exact local authorization recorded."):
        `Recorded mission state: ${display(next.state)}.`);
    });
  }
  async function save(e) {
    if(!trusted(e)||view?.state!=="REVIEW_READY")return;
    await perform(async()=>{
      const receipt=await invoke("native_workforce_export",{id:view.id,head:view.head});
      if(receipt===null){setNotice("No destination selected.");return;}
      if(!DIGEST.test(receipt?.sha256))throw Error("Unexpected local package receipt.");
      setDigest(receipt.sha256);
      setNotice("Draft PR handoff package saved locally. No branch or PR was published.");
    });
  }
  const recordedRoles=[["Local operator","Supplies the exact objective and approval."],
    ["Fixed documentation worker","Produces one bounded Markdown artifact in isolated Office storage."],
    ["Separate machine verifier","Checks recorded scope and output. Not an independent human reviewer."],
    ["Independent reviewer","Not verified here. Compare the package against the pinned source before publishing."]];
  return <section className="tt-panel" aria-label="Governed Workforce desk">
    <header className="tt-panel-head"><small>NATIVE WORKFORCE · DOCUMENTATION PILOT</small><h3>Governed Workforce</h3></header>
    <p><strong>{full}</strong>. The native pilot can prepare a single new Markdown document locally. It does not run arbitrary code, use credentials, contact GitHub, or mutate any repository.</p>
    <button type="button" disabled={busy} onClick={e=>trusted(e)&&perform(refresh)}>
      {opened?"Reload repository missions":"Open repository missions"}
    </button>
    <p role="status" aria-live="polite">{busy?"Working in local Office storage…":notice}</p>
    {opened&&<>
      {PDFPhiReturn&&!localSnapshot&&full==="MichaelWave369/PDFPhi"&&<Suspense fallback={null}><PDFPhiReturn/></Suspense>}
      <details><summary>Role and verification boundaries</summary>
        <dl>{recordedRoles.map(([label,value])=><React.Fragment key={label}><dt>{label}</dt><dd>{value}</dd></React.Fragment>)}</dl>
      </details>
      {missions?.length===0&&<p>No stored missions for this repository.</p>}
      {!!missions?.length&&<label>Local mission
        <select value={view?.id??""} disabled={busy} onChange={e=>{
          if(!e.target.value){setView(null);setArmed("");setDigest("");return;}
          const next=missions.find(m=>m.id===e.target.value);
          if(next){setView(next);setArmed("");setDigest("");}
        }}>
          <option value="">Select a mission</option>
          {missions.map(m=><option key={m.id} value={m.id}>{m.manifest.title??m.id} · {display(m.state)}</option>)}
        </select>
      </label>}
      {pilotDesk&&!view&&<section aria-label="One-click local pilot preparation">
        <h4>Local pilot · fixed review card</h4>
        <p>Prepare one private Markdown task without writing a brief. Review the exact scope and approve once. The existing native worker produces the document and checks it locally. No checkout writes, model calls, project tests, or publication.</p>
        <label>Reviewed pilot source SHA <input value={draft.sourceSha} name="sourceSha" onChange={change} maxLength={40} autoComplete="off" disabled={busy}/></label>
        <p>Enter an independently checked revision. This form does not verify the repository or whether the proposed path is unused.</p>
        <button type="button" disabled={busy||!localPilotMission(full,draft.sourceSha)} onClick={preparePilot}>Prepare fixed local pilot</button>
      </section>}
      <details open={!!initialBody&&!view}><summary>Propose one bounded development objective</summary>
        <p>Use an exact independently checked source revision. A locally entered pin is an integrity binding, not proof of the remote base. Re-review if the base changes.</p>
        {localSnapshot&&<p>Only missions for this snapshot's HEAD are shown. Reselect the checkout to change revisions.</p>}
        {!localSnapshot&&SHA.test(sourceSha??"")&&<button type="button" disabled={busy} onClick={e=>trusted(e)&&setDraft(last=>({...last,sourceSha}))}>Use displayed source pin</button>}
        <form className="wf-fields" onSubmit={e=>e.preventDefault()}>
          <label>Exact source SHA <input name="sourceSha" readOnly={localSnapshot} value={draft.sourceSha} onChange={change} maxLength={40} autoComplete="off" required/></label>
          <label>New documentation path <input name="path" value={draft.path} onChange={change} maxLength={72} placeholder="docs/mission-notes.md" required/></label>
          <label>Project objective <textarea name="objective" value={draft.objective} onChange={change} maxLength={600} rows={3} required/></label>
          <label>Document title <input name="title" value={draft.title} onChange={change} maxLength={100} required/></label>
          <label>Proposed Markdown body <textarea name="body" value={draft.body} onChange={change} maxLength={3700} rows={6} required/></label>
          {!!draft.body&&!plain(draft.body,3700,true)&&<p role="alert">Edit the body to 3,700 UTF-8 bytes or less. Remove links, brackets, code blocks, backticks, tabs, angle brackets and surrounding whitespace. Current size {byteLength(draft.body)} bytes.</p>}
          <button type="button" disabled={!fieldsValid||busy} onClick={propose}>Record local proposal</button>
        </form>
      </details>
      {view&&<section aria-label="Mission custody record">
        <h4>Mission: {display(view.state)}</h4>
        <dl><dt>Session</dt><dd><code>{view.id}</code></dd>
          <dt>Ledger head</dt><dd><code>{view.head}</code></dd>
          <dt>Pinned source</dt><dd><code>{view.manifest.sourceSha??view.manifest.source_sha}</code></dd>
          <dt>Allowed path</dt><dd><code>{view.manifest.path??view.manifest.allowedPath??view.manifest.allowed_path}</code></dd>
          <dt>Mission binding</dt><dd><code>{view.manifestSha??"No binding returned"}</code></dd>
          <dt>Independent human verification</dt><dd>Not verified by this workspace.</dd>
        </dl>
        <details open={view.state==="SCOPED"}><summary>Exact manifest and completion gates</summary>
          <pre className="wf-record">{jsonLiteral(view.manifest)}</pre></details>
        {view.state==="PROPOSED"&&<button type="button" disabled={busy} onClick={e=>act(e,"scope")}>Validate and show bounded scope</button>}
        {view.expired&&<p>The local approval window has expired. No further work or handoff is available from this mission.</p>}
        {view.state==="SCOPED"&&<fieldset disabled={busy||view.expired||!DIGEST.test(view.manifestSha??"")}>
          <legend>Human mission authorization</legend>
          <label><input type="checkbox" checked={armed===view.manifestSha&&!!armed} onChange={e=>{
            if(trusted(e))setArmed(e.target.checked?view.manifestSha:"");
          }}/> I approve one bounded local run of this exact manifest and its machine checks. No remote publication.</label>
          <button type="button" disabled={!armed||armed!==view.manifestSha} onClick={e=>act(e,"authorize")}>Authorize exact local mission</button>
        </fieldset>}
        {["AUTHORIZED","QUEUED"].includes(view.state)&&<button type="button" disabled={busy} onClick={e=>act(e,"run")}>Resume authorized local mission</button>}
        {["RUNNING","VERIFYING"].includes(view.state)&&
          <button type="button" disabled={busy} onClick={e=>act(e,"recover")}>Inspect and settle interrupted mission</button>}
        {view.state==="REVIEW_READY"&&<>
          {typeof view.artifact==="string"&&<details><summary>Inspect generated document (plain text)</summary><pre className="wf-record">{view.artifact}</pre></details>}
          {typeof view.artifact==="string"&&PATH.test(view.manifest.path)&&<details>
            <summary>Proposed new file diff · verify the path is unused</summary>
            <pre className="wf-record">{newFileDiff(view.manifest.path,view.artifact)}</pre>
          </details>}
          <p>Local machine verification recorded. Review the artifact and make a separate decision about any upload or draft PR.</p>
          {localSnapshot&&selectionId&&!view.expired&&view.id===view.manifestSha&&DIGEST.test(view.id)&&
            DIGEST.test(view.head)&&view.manifest.repo===full&&view.manifest.source_sha===sourceSha&&
            PATH.test(view.manifest.path)&&typeof view.artifact==="string"&&
            <CreateDocument key={selectionId+view.head} selectionId={selectionId} view={view} busy={busy} perform={perform}/>}
          <button type="button" disabled={busy||view.expired} onClick={save}>Save draft PR handoff package</button>
          {!!digest&&<p>Local package SHA-256: <code>{digest}</code></p>}
          <button type="button" disabled={busy} onClick={e=>act(e,"close")}>Close review record</button>
        </>}
        {!terminal.has(view.state)&&<>
          <button type="button" disabled={busy} onClick={e=>act(e,"revoke")}>Revoke local mission authorization</button>
          <button type="button" disabled={busy} onClick={e=>act(e,"cancel")}>Cancel local mission</button>
        </>}
        {!!view.events.length&&<details><summary>Replay evidence ({view.events.length})</summary>
          <ol>{view.events.map((event,i)=><li key={event.head??event.seq??i}>
            <details><summary>{display(event.state??event.kind??event.event?.kind??`Record ${i+1}`)}</summary>
              <pre className="wf-record">{jsonLiteral(event)}</pre></details></li>)}</ol>
        </details>}
      </section>}
    </>}
  </section>;
}

function newFileDiff(path,artifact){
  const lines=artifact.replace(/\n$/,"").split("\n");
  return ["--- /dev/null","+++ b/"+path,"@@ -0,0 +1,"+lines.length+" @@",...lines.map(line=>"+"+line)].join("\n")+"\n";
}
