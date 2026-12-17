import React,{useEffect,useRef,useState} from "react";
import {invoke} from "@tauri-apps/api/core";
import fixture from "./fixtures/xi-addressing-v1.json?raw";
import {modes,PLAN_KEY,readXiPlans} from "./xi-formation.mjs";
import {advisoryInventory,advisoryPlans,advisorySlots,reviewXiAdvisory} from "./xi-advisory.mjs";

const aptitudeText={missing_aptitude_pair:"No exact Aptitude pair. No recommendation.",
  blind_scoring_required:"Blind scores are missing. No recommendation.",
  aptitude_evidence_unconfirmed:"Latest Aptitude receipts or scores could not be confirmed. No recommendation.",
  right_fit_hold:"Right Fit held this comparison.",
  manual_review_candidate:"Right Fit suggests a candidate for human review only."};
const academyText={no_transcript:"No Academy transcript for this desk.",
  prior_profile:"Academy transcript does not establish the current profile.",
  curriculum_unconfirmed:"The active curriculum could not be confirmed in the transcript.",
  current_exercise_only:"Current Academy exercise evidence only. This does not change the Right Fit decision.",
  academy_evidence_unconfirmed:"Academy evidence could not be validated."};
const academyState={retained_baseline_exact:"Retained exact baseline",no_active_baseline_exact:"No active exact baseline",
  baseline_inconsistent_or_incomplete:"Baseline inconsistent or incomplete"};
const wrap={overflowWrap:"anywhere"};

export function XiRightFitAdvisory(){
  const [data,show]=useState(null),[report,result]=useState(null),[formation,choose]=useState("");
  const [slot,pick]=useState(""),[model,changeModel]=useState(""),[set,changeSet]=useState(1);
  const [notice,say]=useState(""),[busy,lock]=useState(false);
  const alive=useRef(false),pending=useRef(false),version=useRef(0);
  useEffect(()=>{
    alive.current=true;
    const invalidate=()=>{version.current++;result(null);say("Local evidence changed. Read again.");};
    window.addEventListener("storage",invalidate);
    return ()=>{alive.current=false;version.current++;window.removeEventListener("storage",invalidate);};
  },[]);
  const run=fn=>async e=>{
    if(!e.nativeEvent.isTrusted||pending.current)return;
    const tick=++version.current;
    const active=()=>alive.current&&version.current===tick;
    pending.current=true;lock(true);result(null);say("");
    try{await fn(active);}catch(err){if(active())say(String(err));}
    finally{pending.current=false;if(alive.current)lock(false);}
  };
  const edit=fn=>{fn();version.current++;result(null);say("");};
  async function load(active){
    show(null);choose("");pick("");changeModel("");
    const plansRaw=localStorage.getItem(PLAN_KEY);
    const plans=advisoryPlans(await readXiPlans(plansRaw,fixture));
    const tags=advisoryInventory(await invoke("native_local_models"));
    if(active()&&localStorage.getItem(PLAN_KEY)===plansRaw){show({plans,plansRaw,tags});say("Sealed formations and local model tags read.");}
    else if(active())throw Error("Formation history changed. Read again.");
  }
  async function review(active){
    const r=await reviewXiAdvisory({store:localStorage,invoke,fixture,plansRaw:data.plansRaw,
      formationPin:formation,slotId:slot,challenger:data.tags.find(x=>x.name===model),set,active});
    if(active()){result(r);say("Advisory read complete. Nothing was assigned or run.");}
  }
  const plan=data?.plans.find(x=>x.plan.sha256===formation)?.plan;
  const slots=plan?advisorySlots(plan):[],selected=slots.find(p=>p.id===slot);
  const options=selected?.model?(data?.tags??[]).filter(m=>m.name!==selected.model.name&&m.digest!==selected.model.digest):[];
  const observed=selected?.model&&data.tags.some(m=>m.name===selected.model.name&&m.digest===selected.model.digest);
  return <details>
    <summary>Right Fit Advisory · read only</summary>
    <p>Compare a selected desk’s frozen model with one exact local tag using saved Aptitude and Academy evidence. This is not model compatibility, competence for XI, or permission to run or send anything.</p>
    <fieldset disabled={busy}>
      <button type="button" onClick={run(load)}>Read advisory inputs</button>
      {data&&<label>Advisory formation<select value={formation} onChange={e=>edit(()=>{choose(e.target.value);pick("");changeModel("");})}>
        <option value="">Choose a sealed formation with a desk</option>
        {data.plans.map(({plan:p})=><option key={p.sha256} value={p.sha256}>{modes[p.body.mode]} · row {p.body.source.row} · {p.sha256.slice(0,12)}</option>)}
      </select></label>}
      {plan&&<label>Advisory desk<select value={slot} onChange={e=>edit(()=>{pick(e.target.value);changeModel("");})}>
        <option value="">Choose a selected desk</option>
        {slots.map(p=><option key={p.id} value={p.id}>{p.name} · {p.id} · {p.model?.name??"No frozen model"}</option>)}
      </select></label>}
      {selected&&!observed&&<p>No exact current tag for the frozen model. No recommendation.</p>}
      {observed&&<>
        <p>Frozen model: {selected.model.name} <code style={wrap}>{selected.model.digest}</code></p>
        <label>Advisory comparison model<select value={model} onChange={e=>edit(()=>changeModel(e.target.value))}>
          <option value="">Choose a distinct local model</option>
          {options.map(m=><option key={m.name} value={m.name}>{m.name} · {m.digest.slice(0,12)}</option>)}
        </select></label>
        <label>Advisory Academy exercise set<select value={set} onChange={e=>edit(()=>changeSet(Number(e.target.value)))}>
          {Array.from({length:9},(_,i)=><option key={i}>{i+1}</option>)}
        </select></label>
        <button type="button" disabled={!model} onClick={run(review)}>Review saved fit evidence</button>
      </>}
    </fieldset>
    {report&&<section aria-label="Read-only fit evidence">
      <p>Desk {report.desk} · synthetic source row {report.source.row}. Snapshot only; reread after any changes.</p>
      <p>{aptitudeText[report.aptitude.state]} {report.aptitude.suggestion?.name??""}</p>
      {report.aptitude.state==="right_fit_hold"&&<p>{report.aptitude.reason}</p>}
      {report.aptitude.scores.map(s=><div key={s.finish}>{s.name} · {s.points}/8 · receipt <code style={wrap}>{s.finish}</code></div>)}
      <p>{academyText[report.academy.status]}</p>
      {report.academy.models.map(x=><details key={x.model.digest}>
        <summary>{x.model.name} · {academyState[x.state]}</summary>
        {x.results.map(r=><p key={r.sha256}>{r.arm} · {r.result}{r.withdrawn?" · withdrawn":""} <code style={wrap}>{r.sha256}</code></p>)}
      </details>)}
      <p>Authority: none. No staffing change, inference, or delivery.</p>
    </section>}
    <p role="status">{notice}</p>
  </details>;
}
