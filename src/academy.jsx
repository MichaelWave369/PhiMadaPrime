import React,{useState,useRef,useEffect} from "react";
import {invoke} from "@tauri-apps/api/core";
import {DeskPortrait} from "./valley-desk.jsx";
import {jobs} from "./mission.mjs";
import {courses,stages,suggest,key,readPlan,savePlan,lesson,exercise,compare,progression} from "./academy.mjs";
import {AcademyTranscript} from "./academy-transcript.jsx";
import {AcademySkillPack} from "./academy-skillpack.jsx";
import {AcademyTransfer} from "./academy-transfer.jsx";
import {AcademyFormation} from "./academy-formation.jsx";
import {AcademyContinuity} from "./academy-continuity.jsx";
import {AcademyEnsemble} from "./academy-ensemble.jsx";
import {AcademyActivation} from "./academy-activation.jsx";
import "./academy.css";

function initial(desk){
  try{return readPlan(localStorage,desk);}
  catch{return null;}
}
function Studio({desk,worker,visit}){
  const [saved,store]=useState(()=>initial(desk));
  const [plan,set]=useState(saved?.current),[brief,write]=useState(""),[setNumber,pick]=useState(1);
  const [report,show]=useState(null),[busy,lock]=useState(false),[notice,say]=useState("");
  const active=useRef(true);
  useEffect(()=>{active.current=true;return ()=>{active.current=false;};},[]);
  if(!saved)return <p role="alert">Local study plan unreadable. Preserve this profile before changing it.</p>;
  const route=suggest(brief,desk);
  const run=action=>async e=>{
    if(!e.nativeEvent.isTrusted||busy)return;
    lock(true);say("");
    try{await action();}catch(err){say(String(err));}finally{lock(false);}
  };
  function edit(next){set(next);show(null);say("");}
  function toggle(i){
    const a=plan.modules;
    edit({...plan,modules:a.includes(i)?a.filter(n=>n!==i):[...a,i]});
  }
  async function save(next){
    const result=await navigator.locks.request(key(desk),()=>{
      if(!active.current)throw Error("Office closed.");
      return savePlan(localStorage,desk,saved.raw,next);
    });
    store(result);edit(result.current);say("Study plan saved for desk "+desk+".");
  }
  async function open(arm){
    const task={desk:String(desk).padStart(2,"0"),worker:worker.name,role:worker.role};
    if(arm==="brief")return visit({...task,idea:brief,academy:{instructions:lesson(plan),arm}});
    const lab=await exercise(desk,worker,plan,setNumber);
    if(active.current)visit({...task,idea:lab.idea,academy:{arm,session:lab.code+"-"+(arm==="guided"?"a":"b")+crypto.randomUUID().slice(10),
      instructions:arm==="guided"?lab.instructions:""}});
  }
  async function results(){
    show(null);
    const lab=await exercise(desk,worker,plan,setNumber);
    const history=await invoke("dream_sessions"),sets=[];
    for(let number=1;number<=9;number++){
      if(!active.current)return;
      const task=number===setNumber?lab:await exercise(desk,worker,plan,number);
      const result=await compare(task,history,jobId=>invoke("dream_recover",{jobId}));
      sets.push({number,...result});
    }
    show({...sets[setNumber-1],answer:lab.answer,progress:progression(sets,plan.stage)});
  }
  return <>
    <fieldset disabled={busy}>
      <div className="academy-layout">
        <div><DeskPortrait index={desk-1} pose="Reading"/>
          <label>Learning stage<select value={plan.stage} onChange={e=>edit({...plan,stage:Number(e.target.value)})}>
            {stages.map(([s],i)=><option value={i} key={s}>{s}</option>)}
          </select></label>
          <p>{stages[plan.stage][1]}</p>
        </div>
        <div><small>COURSES · {plan.modules.length} / 2 ACTIVE</small>
          <div className="academy-courses">{courses.map(({name,school},i)=>
            <button key={name} aria-pressed={plan.modules.includes(i)}
              disabled={plan.modules.includes(i)?plan.modules.length===1:plan.modules.length===2} onClick={()=>toggle(i)}>
              <small>{school}</small>{name}</button>)}</div>
          <p>Choose two subjects for a hybrid. Select an active course to remove it when two are active.</p>
        </div>
      </div>
      <details><summary>Preview teaching instructions</summary><pre>{lesson(plan)}</pre></details>
      <button className="gold" onClick={run(()=>save(plan))}>Save study plan</button>
      <button disabled={!saved.previous} onClick={run(()=>save(saved.previous))}>Restore previous plan</button>
      <button onClick={()=>edit(saved.current)}>Discard edits</button>
      <p role="status">{notice}</p>
      <h3>Apply to a brief</h3>
      <label>Practice brief<textarea rows={3} value={brief} maxLength={3000} onChange={e=>write(e.target.value)}
        placeholder="Compare a baseline with a GPU memory experiment…"/></label>
      <p>Suggested by keyword · {route.map(r=>courses[r.i].name+" ("+(r.hits.join(", ")||"desk default")+")").join(" + ")}</p>
      <button onClick={()=>edit({...plan,modules:route.map(r=>r.i)})}>Use suggestion</button>
      <button disabled={!brief.trim()} onClick={run(()=>open("brief"))}>Stage brief in Dream Desk</button>
      <h3>Compare practice runs</h3>
      <p>Save your plan first to return to it. Stage each arm separately and send once in Dream Desk with the same model. Use a new set for a fresh example. Edited settings or repeated sessions are excluded.</p>
      <label>Practice set<select value={setNumber} onChange={e=>{pick(Number(e.target.value));show(null);}}>
        {Array.from({length:9},(_,i)=><option key={i}>{i+1}</option>)}
      </select></label>
      <button onClick={run(()=>open("baseline"))}>Stage baseline</button>
      <button onClick={run(()=>open("guided"))}>Stage guided</button>
      <button className="gold" onClick={run(results)}>Compare saved runs</button>
    </fieldset>
    {!import.meta.env.VITE_PUBLIC_PAGES&&<AcademySkillPack plan={plan} loadDraft={edit}/>}
    {!import.meta.env.VITE_PUBLIC_PAGES&&<AcademyTransfer desk={desk} worker={worker} visit={visit}/>}
    {!import.meta.env.VITE_PUBLIC_PAGES&&<AcademyFormation desk={desk} worker={worker} plan={plan}/>}
    {!import.meta.env.VITE_PUBLIC_PAGES&&<AcademyContinuity desk={desk} worker={worker}/>}
    {!import.meta.env.VITE_PUBLIC_PAGES&&<AcademyEnsemble desk={desk} worker={worker}/>}
    {!import.meta.env.VITE_PUBLIC_PAGES&&<AcademyActivation desk={desk} worker={worker} plan={plan}/>}
    {!import.meta.env.VITE_PUBLIC_PAGES&&<AcademyTranscript desk={desk} worker={worker} plan={plan}/>}
    {report&&<section className="academy-results">
      <h4>Set {setNumber} · Expected answer {report.answer}</h4>
      <p>{report.excluded} excluded · Exact answers apply only to this exercise. No promotion, staffing change or ANC award.</p>
      {!report.groups.length&&<p>No matching runs for this desk, profile, stage and course selection.</p>}
      {report.groups.map(g=><div key={g.model+g.digest}><strong>{g.model}</strong><code>{g.digest}</code>
        {["baseline","guided"].map(arm=><details key={arm}><summary>{arm} · {g[arm].length?
          g[arm].filter(x=>x.exact).length+" / "+g[arm].length+" exact":"Missing"}</summary>
          {g[arm].map(r=><p key={r.finish}>{r.exact?"Exact":"Mismatch"} · {r.stats}<code>{r.finish}</code></p>)}
        </details>)}
      </div>)}
      <h4>Stage progress · all nine sets</h4>
      <p>Latest comparable attempts per set. A suggestion needs three paired sets, every guided answer exact and at least two exact baselines.</p>
      {report.progress.map(g=><div key={g.model+g.digest}>
        <strong>{g.model} · {g.digest.slice(0,12)}</strong>
        <p>{g.total} paired · {g.baseline} baseline exact · {g.guided} guided exact. {g.advice}</p>
        {g.next!==null&&<button onClick={()=>edit({...plan,stage:g.next})}>Preview next stage</button>}
      </div>)}
    </section>}
  </>;
}

export function Academy({profiles,initialDesk,visit,close}){
  const [desk,choose]=useState(initialDesk||1);
  return <section className="mission academy" aria-label="Desk Academy">
    <button onClick={close}>Back to tasks</button>
    <div className="academy-sign"><small>PHI369 · SILICON VALLEY 1995</small><h2>Desk Academy</h2></div>
    <label>Student desk<select value={desk} onChange={e=>choose(Number(e.target.value))}>
      {profiles.map((p,i)=><option key={i} value={i+1}>{i+1} · {p.name} · {jobs[i][0]}</option>)}
    </select></label>
    <p>Swap teaching prompts for the next request. Model weights and permissions stay unchanged. Switching desks clears unsaved edits.</p>
    <Studio key={desk} desk={desk} worker={profiles[desk-1]} visit={visit}/>
  </section>;
}
