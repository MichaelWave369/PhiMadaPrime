import {ExternalOffices,officeRooms} from "./external-offices.jsx";
import React,{useEffect,useMemo,useState} from "react";
import {OPERATORS,ORI_COUNCIL,BOT_BLUEPRINTS,thinktankSnapshot} from "./thinktank-model.mjs";
import {handoffText} from "./missions.mjs";
import {VesselEvidence} from "./vessel-evidence.jsx";
import {CouncilProvenance} from "./council-provenance.jsx";
import {TriBrainSnapshotViewer} from "./tri-brain-viewer.jsx";
import {InferenceObservatory} from "./inference-observatory.jsx";
import {MissionRouter} from "./thinktank-router.jsx";
import {VerifiedPipelineFactory} from "./verified-pipeline.jsx";
import "./thinktank.css";
import {MondayDesk} from "./monday-desk.jsx";
import {OriDesk} from "./ori-desk.jsx";
import {ProjectStudy} from "./project-study.jsx";
import {RoundTable} from "./round-table.jsx";
import {EpistemeDesk} from "./episteme-desk.jsx";
import {CognitiveFoundry} from "./cognitive-foundry.jsx";
import {PersonalityLab} from "./mpfb369-lab.jsx";
import {OfficeRegistry} from "./office-registry.jsx";
import {FoundryLab} from "./foundry-lab.jsx";
import {nativeOffice,NativePlanning} from "./native-planning.jsx";

import {ThinkStudio} from "./thinktank-studio.jsx";
import {Badge,Portrait,Automaton} from "./thinktank-cast.jsx";
import {BayLight} from "./valley-marquee.jsx";
import "./thinktank-studio.css";

const PAGES=[
  ["overview","ThinkTank","◈"],["router","Mission Router","⑂"],["pipeline","Pipeline Factory","◇"],["bots","PhiBots","⚙"],["repos","Repo Health","▤"],
  ["builds","Build Queue","≋"],["oversight","Human Oversight","⬡"],
  ["ori","Ori Council","✦"],["pocket","PocketBrain","▣"],
  ["trust","Evidence & Trust","⬡"],["provenance","Council Provenance","◎"],["tribrain","Three-Brain Ledger","◈"],
  ["inference","Inference Observatory","▦"]
];
const LOCAL_ROOMS=[["native","Dream Desk","✦"],["round-table","Round Table","◎"],["project","Project review","▤"],["foundry","Model Foundry","Φ"],["registry","Model Registry","▥"],["monday","Monday Local","◐"],["mpfb","Personality Lab","⌁"],["ori-memory","ORI Memory","✺"],["cognitive-foundry","Cognitive Foundry","✶"],["episteme","ΦEpisteme","∑"]];
const summaryText="DESIGN / REVIEW ONLY · No runtime, grants, or automatic dispatch connected";
function Panel({title,eyebrow,children,className=""}){
  return <section className={"tt-panel "+className}><header className="tt-panel-head">
    {eyebrow&&<small>{eyebrow}</small>}<h3>{title}</h3>
  </header>{children}</section>;
}
function Evidence({observation}){
  return <span className={"tt-evidence "+observation.kind} title={observation.ci||observation.label}>
    <span aria-hidden="true">●</span> {observation.label}
  </span>;
}
function NumberCard({value,label,detail}){
  return <div className="tt-number"><strong>{value}</strong><span>{label}</span>{detail&&<small>{detail}</small>}</div>;
}
function PersonaCards({people,selected,onSelect,working=false}){
  return <div className="tt-personas">{people.map(person=>
    <button type="button" key={person.id} className={"tt-persona "+person.tone+(selected===person.id?" chosen":"")}
      aria-pressed={selected===person.id} onClick={()=>onSelect(person.id)}>
      <Badge id={person.id}/>
      <strong>{person.name}</strong><span>{person.role}</span>
      <small>{working?"LOCAL ROLE · SELECT TO BRIEF":"ROLE BLUEPRINT · NOT ONLINE"}</small>
    </button>)}</div>;
}
function RepoRows({repos,onInspectRepo,onVisit,busy={}}){
  return repos.length?<div className="tt-repo-list">{repos.map(repo=>
    <article className="tt-repo-row" key={repo.id}>
      <div className="tt-repo-name"><strong>{repo.name}</strong>
        <small>{repo.exampleOnly?"Catalog example · not confirmed live":repo.archived?"Archived public repository":"Public repository"}</small></div>
      <Evidence observation={repo.observation}/>
      <div className="tt-row-actions">
        <button type="button" onClick={()=>onVisit(repo.name)} disabled={repo.exampleOnly}>Visit desk</button>
        <button type="button" disabled={repo.exampleOnly||busy[repo.id]===true}
          onClick={()=>onInspectRepo(repo.id)}>
          {busy[repo.id]?"Checking…":"Inspect CI"}
        </button>
      </div>
    </article>)}</div>:<p className="tt-empty">No repositories match this selection.</p>;
}
function MissionRows({missions,reviewed,pinned,onReview,onPin,onCopy}){
  if(!missions.length)return <p className="tt-empty">No validated Agentora mission plan loaded. Open the existing Mission Board or import a plan to see review proposals here.</p>;
  return <div className="tt-missions">{missions.slice(0,24).map(m=>
    <article className="tt-mission" key={m.id}>
      <div><small>PROPOSAL · PRIORITY {m.priority??"UNSCORED"}</small>
        <strong>{m.repoName} · {m.check.replaceAll("_"," ")}</strong><p>{m.summary}</p>
        <small>HEAD {m.headSha?.slice(0,12)||"UNVERIFIED"} · NEVER DISPATCHED</small></div>
      <div className="tt-mission-controls">
        <button type="button" aria-pressed={reviewed[m.id]===true} onClick={()=>onReview(m.id)}>
          {reviewed[m.id]?"Reviewed locally":"Mark reviewed locally"}</button>
        <button type="button" aria-pressed={pinned[m.id]===true} onClick={()=>onPin(m.id)}>
          {pinned[m.id]?"Unpin":"Pin"}</button>
        <button type="button" onClick={()=>onCopy(m)}>Copy proposal</button>
      </div>
    </article>)}</div>;
}
export function ThinkTank({light="sunset",onLight,office,initialBrief,inbox,rows=[],catalogState="loading",signals={},signalsBusy={},
  missions=[],reviewedJobs={},pinnedJobs={},plan=null,onInspectRepo=()=>{},
  onVisit=()=>{},onReview=()=>{},onPin=()=>{},onClose=()=>{},onOpenMissionBoard=()=>{}}){
  const [page,setPage]=useState(nativeOffice?(initialBrief?.room??"native"):"overview");
  const [paused,setPaused]=useState(false),[scene,setScene]=useState(true);
  const [dreamRole,setDreamRole]=useState(initialBrief?.role??"brainc");
  const working=nativeOffice&&office?.enabled===true;
  useEffect(()=>{if(!working&&page.startsWith("office-"))setPage("native");},[working,page]);
  const [brief,setBrief]=useState(""),[handoff,setHandoff]=useState(initialBrief??null);
  const [showFleet,setShowFleet]=useState(()=>{
    if(!nativeOffice||working)return true;
    try{return localStorage.getItem("phimada.showFleet")==="yes";}catch{return false;}
  });
  useEffect(()=>{if(working)setShowFleet(true);},[working]);
  function toggleFleet(){
    if(showFleet&&PAGES.some(([id])=>id===page))open("native");
    try{localStorage.setItem("phimada.showFleet",showFleet?"no":"yes");}catch{/* Optional layout preference. */}
    setShowFleet(!showFleet);
  }
  const [oriFocus,setOriFocus]=useState(false);
  const [r36Report,setR36Report]=useState(null);
  const [selectedOperator,setSelectedOperator]=useState("brainc");
  const [selectedOri,setSelectedOri]=useState("ori-prime");
  const [search,setSearch]=useState("");
  const [filter,setFilter]=useState("all");
  const [notice,setNotice]=useState("");
  const view=useMemo(()=>thinktankSnapshot({
    rows,signals,missions,reviewed:reviewedJobs,pinned:pinnedJobs,catalogState
  }),[rows,signals,missions,reviewedJobs,pinnedJobs,catalogState]);
  const visibleRepos=useMemo(()=>view.repos.filter(repo=>
    repo.name.toLowerCase().includes(search.trim().toLowerCase())&&
    (filter==="all"||repo.observation.kind===filter)),[view.repos,search,filter]);
  const inspectedRepos=view.repos.filter(repo=>repo.observation.kind!=="unknown").slice(0,8);
  const focusOperator=OPERATORS.find(x=>x.id===selectedOperator)||OPERATORS[0];
  const focusOri=ORI_COUNCIL.find(x=>x.id===selectedOri)||ORI_COUNCIL[0];
  async function copyProposal(m){
    if(!plan){setNotice("A validated Agentora plan must be loaded before a handoff can be copied.");return;}
    try{
      if(!navigator.clipboard?.writeText)throw Error("Clipboard unavailable");
      await navigator.clipboard.writeText(handoffText(m,plan));
      setNotice("Review-only proposal copied. No task dispatched or approved.");
    }catch{setNotice("Clipboard unavailable; no proposal sent or executed.");}
  }
  function open(pageName,data=null){setHandoff(data);setOriFocus(false);setPage(pageName);setNotice("");}
  const offices=working&&!import.meta.env.VITE_PUBLIC_PAGES?officeRooms:[];
  const title=[...offices,...LOCAL_ROOMS,...PAGES].find(([id])=>id===page)?.[1]??"ThinkTank";
  const who=page==="native"?OPERATORS.find(p=>p.id===dreamRole):
    page==="overview"?focusOperator:page==="ori"?focusOri:null;
  return <div className="tt-root tt-valley" data-light={light} data-still={paused||!scene} data-room={page}>
    <ThinkStudio {...{scene,page,title,who,light,paused,setPaused}}/>
    <header className="tt-heading">
      <div><h2 className={scene?"sr-only":""}>Φ <span>{nativeOffice?"ThinkTank":"The ThinkTank"}</span></h2>
        {nativeOffice?<p className="tt-quiet">{working?"Working Office · Local briefs and approved documents · No dispatch or merge authority":"Local models · Human review · No dispatch or merge authority"}</p>:
          <p>Brains decide. Bots do. Humans approve. <strong>Today this is an evidence-aware planning interface.</strong></p>}
      </div>
      <div className="tt-switches">
        {scene&&onLight&&<BayLight {...{light,onLight}}/>}
        {scene&&<button type="button" onClick={()=>setPaused(!paused)}>{paused?"Resume animation":"Pause animation"}</button>}
        <button type="button" aria-expanded={scene} onClick={()=>setScene(!scene)}>{scene?"Hide scene":"Show scene"}</button>
        {nativeOffice?<button type="button" className="tt-return" aria-expanded={showFleet} onClick={toggleFleet}>{showFleet?"Hide fleet rooms":"Show fleet rooms"}</button>:
          <button type="button" className="tt-return" onClick={onClose}>← Return to fleet office</button>}
      </div>
    </header>
    {!nativeOffice&&<p className="tt-reality" role="status">{summaryText}</p>}
    <nav className="tt-nav" data-local={nativeOffice&&!showFleet} aria-label="ThinkTank rooms">{(nativeOffice?[...LOCAL_ROOMS,...(showFleet?PAGES:[])]:PAGES).concat(offices).map(([id,label,glyph])=>
      <button type="button" key={id} className={page===id?"active":""}
        aria-current={page===id?"page":undefined} onClick={()=>open(id)}>
        <span aria-hidden="true">{glyph}</span>{label}</button>)}</nav>
    {!import.meta.env.VITE_PUBLIC_PAGES&&offices.some(([id])=>id===page)&&<ExternalOffices key={page} page={page} open={open}/>}
    {page==="native"&&nativeOffice&&<NativePlanning onRoleChange={setDreamRole} assignment={handoff} inbox={inbox}
      onDraft={working?text=>open("project",{text}):null}/>}
    {page==="project"&&nativeOffice&&<ProjectStudy office={office} initialBody={handoff?.text} assignment={inbox?handoff:null}/>}
    {page==="foundry"&&nativeOffice&&<FoundryLab/>}
    {page==="registry"&&nativeOffice&&<OfficeRegistry/>}
    {page==="monday"&&nativeOffice&&<MondayDesk/>}
    {page==="mpfb"&&nativeOffice&&<>
      <p>Memory integrity is tested separately from personality quality. <button type="button"
        onClick={()=>{open("ori-memory");setOriFocus(true);}}>Open ORI synthetic experiments</button></p>
      <PersonalityLab/>
    </>}
    {page==="ori-memory"&&nativeOffice&&<OriDesk focusExperiments={oriFocus} onOpenPersonality={()=>open("mpfb")}/>}
    {page==="round-table"&&nativeOffice&&<RoundTable assignment={handoff} inbox={inbox}/>}
    {page==="episteme"&&nativeOffice&&<EpistemeDesk/>}
    {page==="cognitive-foundry"&&nativeOffice&&<CognitiveFoundry onOpenPersonality={()=>open("mpfb")}
      onOpenIntegrity={()=>{open("ori-memory");setOriFocus(true);}}/>}
    {page==="trust"&&<VesselEvidence onReportChange={setR36Report} initialReport={r36Report}/>}
    {page==="provenance"&&<CouncilProvenance r36Report={r36Report}
      onOpenR36={()=>open("trust")}/> }
    {page==="tribrain"&&<TriBrainSnapshotViewer onOpenTrust={()=>open("trust")} onOpenProvenance={()=>open("provenance")}/>}
    {page==="inference"&&<InferenceObservatory/>}
    {page==="pipeline"&&<VerifiedPipelineFactory rows={rows} signals={signals}
      signalsBusy={signalsBusy} onInspectRepo={onInspectRepo}/>} 
    {page==="router"&&<MissionRouter missions={missions} plan={plan} rows={rows}
      signals={signals} signalsBusy={signalsBusy} reviewedJobs={reviewedJobs}
      pinnedJobs={pinnedJobs} onInspectRepo={onInspectRepo} onVisit={onVisit}
      onReview={onReview} onPin={onPin} onOpenMissionBoard={onOpenMissionBoard}/>}
    {page==="overview"&&<>
      <PersonaCards people={OPERATORS} selected={selectedOperator} onSelect={setSelectedOperator} working={working}/>
      {working&&<section className="sovereign-tools local-brief" aria-label="Local brief">
        <label><strong>Brief for {focusOperator.name}</strong>
          <textarea rows={2} value={brief} maxLength={8192} onChange={e=>setBrief(e.target.value)}
            placeholder="What should this role work on? Choose a model and send from Dream Desk."/></label>
        <button type="button" disabled={!brief.trim()} onClick={e=>{
          if(e.nativeEvent.isTrusted)open("native",{role:focusOperator.id,idea:brief});
        }}>Open in Dream Desk</button>
      </section>}
      <div className="tt-main-grid">
        <Panel title="Active Mission Grid" eyebrow={working?"THINKTANK CORE / LOCAL BRIEFS":"THINKTANK CORE / REVIEW-ONLY"}>
          <div className="tt-grid-center">
            <Portrait person={focusOperator}/>
            <div className="tt-grid-brief">
              <h4>{focusOperator.name}</h4><p>{focusOperator.scope}</p>
              <span className="tt-quiet">{working?"A brief opens an editable prompt. The model runs only when you send it.":"Conceptual operator role, not an active model session."}</span>
              <div className="tt-inline-metrics">
                <NumberCard value={view.totalRepos??"—"} label="Catalog repos"/>
                <NumberCard value={view.proposalCount} label="Proposals"/>
                <NumberCard value={view.inspected} label="Fresh CI observations"/>
              </div>
            </div>
          </div>
        </Panel>
        <div className="tt-rail">
          <Panel title="Public Evidence" eyebrow="ON-DEMAND GITHUB">
            <div className="tt-stack-stats">
              <NumberCard value={view.evidenceCount} label="Observed green CI"/>
              <NumberCard value={view.failures} label="Observed CI issues"/>
              <NumberCard value={view.stale} label="Stale checks"/>
            </div><p className="tt-quiet">Observed CI is not approval, successful deployment, or functional certification.</p>
          </Panel>
          <Panel title="Review Gate" eyebrow="HUMAN OVERSIGHT">
            <div className="tt-stack-stats"><NumberCard value={view.reviewedCount} label="Locally reviewed"/>
              <NumberCard value={view.pinnedCount} label="Pinned"/></div>
            <button type="button" className="tt-primary" onClick={()=>open("oversight")}>Open review queue →</button>
          </Panel>
        </div>
      </div>
      <div className="tt-workstreams">{[
        ["Operators",OPERATORS.length+" designed","overview"],["Mission Router",view.proposalCount+" proposals","router"],["Pipeline Factory","Design only","pipeline"],["PhiBots",BOT_BLUEPRINTS.length+" roles","bots"],
        ["Repo Health",String(view.totalRepos??"—")+" cataloged","repos"],
        ["Build Queue",view.inspected+" inspected","builds"],
        ["Ori Council",ORI_COUNCIL.length+" distinct roles","ori"],
        ["PocketBrain","Companion concept","pocket"]].map(([name,value,target])=>
        <button type="button" key={name} onClick={()=>open(target)}><strong>{name}</strong><span>{value}</span><small>Explore →</small></button>)}</div>
    </>}
    {page==="bots"&&<>
      <div className="tt-intro"><h3>PhiBots · orchestration deck</h3>
        <p>Seven proposed specialist roles. Worker availability, queues, and execution are not verified by this interface.</p></div>
      <div className="tt-bot-grid">{BOT_BLUEPRINTS.map((bot,i)=>
        <article className={"tt-bot "+bot.tone} key={bot.name}>
          <Automaton i={i}/><h3>{bot.name}</h3><p>{bot.role}</p>
          <small>ROLE BLUEPRINT</small><strong>NOT CONNECTED</strong>
        </article>)}</div>
      <Panel title="Proposed task-routing flow" eyebrow="VISUAL PLAN / NO DISPATCH">
        <div className="tt-flow">{["Scout: plan","Builder: draft","Verifier: inspect","Human: review","Merge: handoff","Deploy: release check"].map((x,i)=>
          <span key={x}>{i+1}. {x}</span>)}</div>
        <p className="tt-quiet">Existing R34 PhiBot Crew Deck inspects pinned public manifest definitions. It does not prove running workers. Use the Mission Board to inspect those definitions.</p>
        <button type="button" className="tt-primary" onClick={()=>open("router")}>Open review-only Mission Router →</button>
      </Panel>
    </>}
    {page==="repos"&&<>
      <div className="tt-intro"><h3>Repository Health</h3><p>Based on the public catalog and explicit, on-demand exact-HEAD CI observations. Nothing uninspected is counted healthy.</p></div>
      <div className="tt-metric-strip">
        <NumberCard value={view.totalRepos??"—"} label="Public catalog"/>
        <NumberCard value={view.evidenceCount} label="Observed green"/>
        <NumberCard value={view.failures} label="Observed issue"/>
        <NumberCard value={view.pending} label="Observed pending"/>
        <NumberCard value={view.uninspected} label="Not inspected"/>
      </div>
      <Panel title="Fleet repository table" eyebrow="SEARCH / INSPECT / VISIT">
        <div className="tt-filters"><label>Search repositories
          <input type="search" value={search} placeholder="Name…" onChange={e=>setSearch(e.target.value)}/></label>
          <label>Evidence filter<select value={filter} onChange={e=>setFilter(e.target.value)}>
            <option value="all">All</option><option value="observed">Observed green</option>
            <option value="failure">Observed issue</option><option value="pending">Observed pending</option>
            <option value="stale">Stale</option><option value="unknown">Not inspected / unknown</option>
          </select></label>
        </div><p className="tt-quiet">{visibleRepos.length} of {view.repos.length} catalog rows · inspect a repo to refresh its evidence.</p>
        <RepoRows repos={visibleRepos.slice(0,80)} onVisit={onVisit} onInspectRepo={onInspectRepo} busy={signalsBusy}/>
        {visibleRepos.length>80&&<p className="tt-quiet">Showing first 80 results. Narrow the search to inspect another repository.</p>}
      </Panel>
    </>}
    {page==="builds"&&<>
      <div className="tt-intro"><h3>Build Queue · evidence board</h3>
        <p>Fresh observed CI and Agentora proposals are displayed separately. This public frontend has no runner queue or merge authority.</p></div>
      <div className="tt-metric-strip">
        <NumberCard value={view.evidenceCount} label="Observed green CI"/>
        <NumberCard value={view.failures} label="Observed failures"/>
        <NumberCard value={view.pending} label="Observed pending"/>
        <NumberCard value={view.proposalCount} label="Review proposals"/>
      </div>
      <Panel title="Observed CI at exact repository HEAD" eyebrow="PUBLIC GITHUB / READ-ONLY">
        <RepoRows repos={inspectedRepos} onVisit={onVisit} onInspectRepo={onInspectRepo} busy={signalsBusy}/>
        {inspectedRepos.length===0&&<p className="tt-quiet">Start with Repo Health → Inspect CI. No active builds are assumed.</p>}
      </Panel>
      <Panel title="Planning queue, not a runtime queue" eyebrow="AGENTORA / REVIEW ONLY">
        <MissionRows missions={missions} reviewed={reviewedJobs} pinned={pinnedJobs}
          onReview={onReview} onPin={onPin} onCopy={copyProposal}/>
      </Panel>
    </>}
    {page==="oversight"&&<>
      <div className="tt-intro"><h3>Human Oversight</h3>
        <p>Review, pin, and copy proposals for an external authorized workflow. Marking a proposal reviewed here is not a GitHub approval or permission grant.</p></div>
      <div className="tt-metric-strip">
        <NumberCard value={view.proposalCount} label="Proposals"/>
        <NumberCard value={view.reviewedCount} label="Reviewed locally"/>
        <NumberCard value={view.pinnedCount} label="Pinned locally"/>
        <NumberCard value="0" label="Approvals or grants issued"/>
      </div>
      <Panel title="Review queue" eyebrow="HUMAN AUTHORITY / NO WRITES">
        <MissionRows missions={missions} reviewed={reviewedJobs} pinned={pinnedJobs}
          onReview={onReview} onPin={onPin} onCopy={copyProposal}/>
      </Panel>
      <Panel title="Review boundary" eyebrow="LEDGER ABOVE EGO">
        <p>Before any real build, merge, or deployment: confirm current repository HEAD, required checks, design intent, risk and scope, then authorize in the connected tool that owns the operation.</p>
      </Panel>
    </>}
    {page==="ori"&&<>
      <div className="tt-intro"><h3>Ori Council · a separate team</h3>
        <p>Distinct from Vessie, Gaia, BrainC, and PocketBrain. This council proposes perspectives; it does not impersonate active agents.</p></div>
      <PersonaCards people={ORI_COUNCIL} selected={selectedOri} onSelect={setSelectedOri}/>
      <div className="tt-main-grid">
        <Panel title="Ori Council Chamber" eyebrow="THE SECOND OPERATORS ROOM">
          <div className="tt-grid-center">
            <Portrait person={focusOri} ori/>
            <div className="tt-grid-brief"><h4>{focusOri.name}</h4><p>{focusOri.scope}</p>
              <span className="tt-quiet">No council session or PhiBot dispatch currently connected.</span></div></div>
        </Panel>
        <Panel title="Council to PhiBots" eyebrow="PROPOSED DELEGATION">
          <div className="tt-role-map">
            {["Scout Ori → Scout Bot","Forge Ori → Builder Bot","Guardian Ori → Verifier Bot",
            "Ori Prime → Merge review","Pocket Ori → Doc summaries"].map(x=><span key={x}>{x}</span>)}
          </div><button type="button" className="tt-primary" onClick={()=>open("bots")}>Inspect bot roles →</button>
          <button type="button" className="tt-primary" onClick={()=>open("router")}>Review council routing →</button>
        </Panel>
      </div>
    </>}
    {page==="pocket"&&<>
      <div className="tt-intro"><h3>PocketBrain Companion</h3>
        <p>Mobile, tablet and Gen.E-Wrist design direction. This responsive preview performs no remote approvals or dispatch.</p></div>
      <div className="tt-device-grid">
        <section className="tt-device phone"><small>PHONE / QUICK TRIAGE</small><h3>▣ PocketBrain</h3>
          <div className="tt-device-item"><strong>{view.proposalCount} proposals</strong><span>Review on full dashboard</span></div>
          <div className="tt-device-item"><strong>{view.failures} observed CI issues</strong><span>Only after public inspection</span></div>
          <div className="tt-device-item"><strong>{view.pinnedCount} pinned</strong><span>Local session only</span></div>
          <button type="button" onClick={()=>open("oversight")}>Open reviews →</button>
        </section>
        <section className="tt-device tablet"><small>TABLET / PORTABLE COMMAND DECK</small><h3>Φ ThinkTank Summary</h3>
          <div className="tt-metric-strip"><NumberCard value={view.totalRepos??"—"} label="Repos"/>
            <NumberCard value={view.inspected} label="Inspected"/><NumberCard value={view.proposalCount} label="Proposals"/></div>
          <p>Check evidence, open missions and hand off proposals with explicit human review.</p>
          <button type="button" onClick={()=>open("repos")}>Open Repo Health →</button>
        </section>
        <section className="tt-device watch"><small>WRIST / GLANCE VIEW</small><h3>Φ</h3>
          <strong>{view.failures} CI issues</strong><span>{view.proposalCount} proposals</span>
          <small>READ-ONLY · NO APPROVAL BUTTON</small>
        </section>
      </div>
    </>}
    {notice&&<p className="tt-notice" role="status">{notice}<button type="button" onClick={()=>setNotice("")}>Dismiss</button></p>}
    <footer className="tt-footer">R35–R37 VISUAL ORCHESTRATION · PUBLIC CATALOG + USER-TRIGGERED GITHUB INSPECTION · ZERO AUTOMATIC WORKER EXECUTION</footer>
  </div>;
}
