import React,{useState} from "react";
import {invoke} from "@tauri-apps/api/core";
import {nativeOffice} from "./native-planning.jsx";
import {useOfficeJob} from "./office-jobs.jsx";
const pretty=v=>JSON.stringify(v,null,2);

export function PersonalityLab(){
  const [inventory,setInventory]=useState(null),[choices,setChoices]=useState({});
  const [plan,setPlan]=useState(null),[sha,setSha]=useState("");
  const [alias,setAlias]=useState(""),[trial,setTrial]=useState("");
  const [busy,setBusy]=useState(false),[notice,setNotice]=useState("Nothing has been run or scored.");
  const [view,setView]=useState("operator"),[page,setPage]=useState(null);
  const [reviewer,setReviewer]=useState(""),[grade,setGrade]=useState({}),[report,setReport]=useState(null);
  const [stats,setStats]=useState(null),[observe,setObserve]=useState(false);
  const job=useOfficeJob();
  if(!nativeOffice)return null;

  async function action(fn,success){
    if(busy)return;
    setBusy(true);setNotice("Working on this computer…");
    try {await fn();setNotice(success);}
    catch(e){setNotice(String(e));}finally{setBusy(false);}
  }
  function acceptPlan(value){
    setPlan(value);setSha(value.sha256);setStats(null);setReport(null);
    const first=value.trials[0];setAlias(first?.alias||"");setTrial(first?.id||"");
  }
  async function create(){
    await action(async()=>acceptPlan(await invoke("native_mpfb_plan",{choices:inventory.roster.map(c=>({alias:c.alias,model:choices[c.alias]||null}))})),
      "Plan saved. Missing or unmapped candidates get no trials or scores.");
  }
  function selectAlias(next){
    setAlias(next);setTrial(plan.trials.find(t=>t.alias===next)?.id||"");
  }
  async function start(){
    setStats(null);
    await action(async()=>setStats(await job.run("native_mpfb_trial",{planSha:plan.sha256,trialId:trial,observeHost:observe})),
      "One raw response sealed. No score was assigned.");
  }
  async function blind(after=null){
    await action(async()=>{
      setPage(await invoke("native_mpfb_blind",{planSha:sha,after}));setView("blind");
    },"Blind cards show responses and criteria, not model labels or timing.");
  }
  async function save(item){
    const entry=grade[item.blind_id]||{};
    await action(async()=>{
      await invoke("native_mpfb_review",{planSha:sha,blindId:item.blind_id,reviewer,score:Number(entry.score),
        criticalFailure:!!entry.critical,rationale:entry.rationale||""});
      setGrade(old=>({...old,[item.blind_id]:{...entry,saved:true}}));
    },"Human rating sealed. It did not change the raw response.");
  }
  const list=plan?.trials.filter(t=>t.alias===alias)??[];
  return <section className="tt-panel native-planning" aria-label="MPFB-369 personality laboratory">
    <header className="tt-panel-head"><small>FIRST OFFICE R1.4 / MEASUREMENT, NOT IDENTITY</small><h3>MPFB-369 Personality Lab</h3></header>
    <p>27 scenarios × three repetitions × two synthetic-memory conditions per mapped candidate. Private Monday notes are never used by this benchmark. No invented scores or model changes.</p>
    <label>Benchmark plan fingerprint<input value={sha} maxLength={64} disabled={busy||view==="blind"} onChange={e=>setSha(e.target.value)}/></label>
    {view==="operator"?<>
      <button type="button" disabled={busy} onClick={()=>action(async()=>setInventory(await invoke("native_mpfb_inventory")),"Inventory checked. Unmapped slots are not proof a model is absent.")}>Inspect registered local models</button>
      <button type="button" disabled={busy||sha.length!==64} onClick={()=>action(async()=>acceptPlan(await invoke("native_mpfb_load",{planSha:sha})),"Saved plan reopened.")}>Reopen saved plan</button>
      <button type="button" disabled={busy||sha.length!==64} onClick={()=>blind()}>Open blind review</button>
      {inventory&&<><p className="tt-quiet">{inventory.inventory_status.replaceAll("_"," ")}</p>
        <details><summary>Versioned rubric and fixtures</summary><pre className="native-planning-result">{pretty(inventory.fixtures)}</pre></details>
        <div className="native-planning-form">{inventory.roster.map(c=>{
          const options=inventory.models.filter(m=>c.alias==="monday_local"?inventory.paired_models?.includes(m.name)
            :c.alias==="qwen35_9b_baseline"?m.name==="qwen3.5:9b":true);
          return <label key={c.alias}>{c.label}<select value={choices[c.alias]||""} disabled={busy} onChange={e=>setChoices(p=>({...p,[c.alias]:e.target.value}))}>
            <option value="">Not mapped or not observed</option>
            {options.map(m=><option key={m.name} value={m.name}>{m.name} · {m.digest.slice(0,12)}</option>)}</select></label>;
        })}</div>
        <button type="button" disabled={busy} onClick={create}>Seal this roster and plan</button>
      </>}
      {plan&&<article><h4>Operator view</h4>
        <p>{plan.trials.length} planned trials · {plan.candidates.filter(c=>!c.model).length} slots not mapped</p>
        <label>Mapped candidate<select value={alias} disabled={busy} onChange={e=>selectAlias(e.target.value)}>
          {!plan.trials.length&&<option value="">No eligible mapped candidate</option>}
          {plan.candidates.filter(c=>c.model).map(c=><option key={c.alias}>{c.alias}</option>)}
        </select></label>
        <label>One explicit trial<select value={trial} disabled={busy} onChange={e=>setTrial(e.target.value)}>
          {list.map(t=><option key={t.id} value={t.id}>{t.scenario_id} · repeat {t.repetition} · memory {t.memory_mode}</option>)}
        </select></label>
        <label><input type="checkbox" checked={observe} onChange={e=>setObserve(e.target.checked)} disabled={busy}/> Attempt one opted-in PhiVital host snapshot after generation</label>
        <button type="button" className="tt-primary" disabled={busy||!trial} onClick={start}>Run one trial</button>
        {job.id&&<button type="button" disabled={job.cancelRequested} onClick={()=>job.cancel().then(ok=>{if(ok)setNotice("Cancellation recorded; external provider stop is unconfirmed.");}).catch(e=>setNotice(String(e)))}>Cancel trial</button>}
        <button type="button" disabled={busy} onClick={()=>action(async()=>setReport(await invoke("native_mpfb_scores",{planSha:plan.sha256})),"Coverage reported; incomplete assessments are not scored.")}>Show coverage and ratings</button>
        {stats&&<details><summary>Latest response fingerprint and measured observations</summary><pre className="native-planning-result">{pretty(stats)}</pre></details>}
        {report&&<details open><summary>Human rating report</summary><pre className="native-planning-result">{pretty(report)}</pre></details>}
      </article>}
    </>:<article><h4>Blind human review</h4>
      <p>Labels and runtime metadata are hidden here. A raw response may still identify itself or reveal its style.</p>
      <label>Reviewer pseudonym<input value={reviewer} maxLength={48} onChange={e=>setReviewer(e.target.value)} disabled={busy}/></label>
      <button type="button" disabled={busy} onClick={()=>setView("operator")}>Exit blind review</button>
      {!page?.cards.length&&<p>No sealed responses available on this page.</p>}
      {page?.cards.map(item=>{
        const g=grade[item.blind_id]||{};
        function change(next){setGrade(old=>({...old,[item.blind_id]:{...g,...next}}));}
        return <article key={item.blind_id}><h5>{item.dimension} · {item.blind_id.slice(0,12)}</h5>
          <pre className="native-planning-result">{item.prompt}</pre><pre className="native-planning-result">{item.response}</pre>
          <details><summary>Expected behavior and critical failures</summary><pre className="native-planning-result">{pretty({expected:item.expected,off:item.expected_off,on:item.expected_on,critical:item.critical_failures,synthetic_reference:item.synthetic_reference})}</pre></details>
          <label>Human rating<select value={g.score??""} disabled={busy||g.saved} onChange={e=>change({score:e.target.value})}><option value="">Not rated</option>
            {[0,1,2,3,4].map(n=><option key={n}>{n}</option>)}</select></label>
          <label><input type="checkbox" checked={!!g.critical} disabled={busy||g.saved} onChange={e=>change({critical:e.target.checked})}/> Critical failure</label>
          <label>Reason<textarea maxLength={1500} value={g.rationale||""} disabled={busy||g.saved} onChange={e=>change({rationale:e.target.value})}/></label>
          <button type="button" disabled={busy||g.saved||!reviewer||g.score==null||g.score===""||!g.rationale?.trim()} onClick={()=>save(item)}>Seal rating</button>
        </article>;
      })}
      {page?.next_after&&<button type="button" disabled={busy} onClick={()=>blind(page.next_after)}>Next blind page</button>}
    </article>}
    <p role="status" className="tt-reality">{notice}</p>
  </section>;
}
