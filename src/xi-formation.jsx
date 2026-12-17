import React,{useEffect,useRef,useState} from "react";
import {invoke} from "@tauri-apps/api/core";
import {PERSONNEL} from "./office-themes.mjs";
import {readRoster,rosterKey} from "./staffing.mjs";
import {OPERATORS} from "./thinktank-model.mjs";
import raw from "./fixtures/xi-addressing-v1.json?raw";
import {XiIndividualVoice} from "./xi-voice.jsx";
import {XiCollectiveVoice} from "./xi-collective.jsx";
import {XiRightFitAdvisory} from "./xi-advisory.jsx";
import {XiReplyHandoff} from "./xi-handoff.jsx";
import {XiIdentityRehearsal} from "./xi-identity.jsx";
import {XiGovernedRehearsal} from "./xi-governance.jsx";
import {buildXiFormation,appendXiPlan,modes,PLAN_KEY,readXiPlans,snapshotXiRoster} from "./xi-formation.mjs";

const availability={
  unassigned:"No saved model",inventory_unavailable:"Inventory unavailable",tag_missing:"Tag not listed",
  digest_changed:"Model digest changed",
  observed_match_not_admitted:"Matching model metadata · not admitted",
  manual_only:"Human review only",not_connected:"External · not connected"
};

function localInputs(){
  return {rosterRaw:localStorage.getItem(rosterKey),profilesRaw:PERSONNEL.map(p=>localStorage.getItem(p.profileKey))};
}
async function observe(){
  const input=localInputs(),key=JSON.stringify(input);
  const roster=readRoster({getItem:()=>input.rosterRaw});
  const profiles=input.profilesRaw.map((r,i)=>{
    if(r===null)return {name:"Agent "+String(i+1).padStart(2,"0"),role:"brainc"};
    const p=JSON.parse(r);
    if(typeof p?.name!=="string"||!p.name.trim()||p.name.length>24||/[\p{Cc}\p{Cf}]/u.test(p.name)||
      !OPERATORS.some(x=>x.id===p.role))throw Error("Invalid saved desk profile. Formation not prepared.");
    return {name:p.name.trim(),role:p.role};
  });
  let observed;
  try{observed=await invoke("native_local_models");}catch{observed=null;}
  if(JSON.stringify(localInputs())!==key)throw Error("Roster or desk profiles changed. Refresh and review again.");
  return {key,roster:await snapshotXiRoster(profiles,roster,observed)};
}
const optionsFor=(report)=>report.body.results.filter(x=>x.status==="address_matched");
export function XiFormationBoard({report}){
  const [snapshot,show]=useState(null),[review,preview]=useState(null),[history,list]=useState([]);
  const [mode,choose]=useState("observer"),[row,pick]=useState(0),[ids,setIds]=useState([]);
  const [notice,say]=useState(""),[busy,lock]=useState(false);
  const active=useRef(false),pending=useRef(false);
  useEffect(()=>{active.current=true;return()=>{active.current=false;};},[]);
  const run=fn=>async e=>{
    if(!e.nativeEvent.isTrusted||pending.current)return;
    pending.current=true;lock(true);say("");
    try{await fn();}catch(err){if(active.current){preview(null);say(String(err));}}
    finally{pending.current=false;if(active.current)lock(false);}
  };
  const change=fn=>{fn();preview(null);say("");};
  async function refresh(){
    preview(null);show(null);
    const v=await observe();
    if(active.current){show(v);say("Planning roster observed. No one was contacted.");}
  }
  async function prepare(){
    preview(null);
    const expected=localStorage.getItem(PLAN_KEY);
    await readXiPlans(expected,raw);
    if(JSON.stringify(localInputs())!==snapshot.key)throw Error("Roster changed. Refresh and review again.");
    const plan=await buildXiFormation(raw,snapshot.roster,{row,mode,ids});
    if(active.current)preview({plan,expected});
  }
  async function seal(){
    if(!navigator.locks)throw Error("Exclusive local formation storage unavailable.");
    await navigator.locks.request(PLAN_KEY,async()=>{
      const v=await observe();
      const fresh=await buildXiFormation(raw,v.roster,{row,mode,ids});
      if(v.key!==snapshot.key)throw Error("Roster or desk profiles changed. Refresh and review again.");
      const saved=await appendXiPlan({store:localStorage,expected:review.expected,plan:review.plan,
        fresh,fixtureRaw:raw,active:()=>active.current&&JSON.stringify(localInputs())===snapshot.key});
      if(active.current){preview(null);list(await readXiPlans(localStorage.getItem(PLAN_KEY),raw));say("Formation sealed locally · "+saved.plan.sha256+". No one was contacted.");}
    });
  }
  function toggle(id,checked){
    if(mode==="individual")setIds(checked?[id]:[]);
    else setIds(previous=>checked?[...previous,id]:previous.filter(x=>x!==id));
  }
  return <details>
    <summary>Formation Board · planning only</summary>
    <p>Choose reviewers for one matched synthetic message. A matching model is metadata, not permission to run it. External offices are listed but not connected.</p>
    <fieldset disabled={busy}>
      <button type="button" onClick={run(refresh)}>Read planning roster</button>
      <button type="button" onClick={run(async()=>{const saved=await readXiPlans(localStorage.getItem(PLAN_KEY),raw);
        if(active.current){list(saved);say("Read "+saved.length+" historical formations. No authority restored.");}})}>Read saved formations</button>
      {snapshot&&<>
        <label>Formation source<select value={row} onChange={e=>change(()=>pick(Number(e.target.value)))}>
          <option value={0}>Choose a matched row</option>
          {optionsFor(report).map(r=><option value={r.row} key={r.row}>Row {r.row} · source #{r.source_id}</option>)}
        </select></label>
        <label>Formation mode<select value={mode} onChange={e=>change(()=>{choose(e.target.value);setIds([]);})}>
          {Object.entries(modes).map(([id,name])=><option key={id} value={id}>{name}</option>)}
        </select></label>
        <ul aria-label="Formation participants">{snapshot.roster.participants.map(p=><li key={p.id}>
          {mode!=="observer"&&mode!=="full"&&(mode!=="executive"||p.kind==="office")&&
            <label><input type="checkbox" aria-label={"Select "+p.id} checked={ids.includes(p.id)}
              onChange={e=>change(()=>toggle(p.id,e.target.checked))}/> Select</label>} {p.id} · {p.name} · {p.role} · {availability[p.availability]}
          {p.model&&<details><summary>Pinned model</summary>{p.model.name}<code>{p.model.digest}</code></details>}
        </li>)}</ul>
        <button type="button" disabled={!row} onClick={run(prepare)}>Preview formation plan</button>
        {review&&<>
          <p>Formation preview · {modes[review.plan.body.mode]} · {review.plan.body.participants.length} selected · authority none</p>
          <button type="button" onClick={run(seal)}>Seal formation locally</button>
        </>}
      </>}
    </fieldset>
    {history.length>0&&<ol aria-label="Historical formations">{history.map(x=><li key={x.sha256}>
      {modes[x.plan.body.mode]} · row {x.plan.body.source.row} · {x.plan.body.participants.length} planned · not contacted
      <details><summary>Historical participants and plan pin</summary>
        <code>{x.plan.sha256}</code>
        <ul>{x.plan.body.participants.map(p=>{
          const saved=x.plan.body.roster.participants.find(r=>r.id===p.id);
          return <li key={p.id}>{saved.name} · {saved.role} · {availability[p.availability]}{saved.model&&
            <div>{saved.model.name} <code>{saved.model.digest}</code></div>}</li>;
        })}</ul>
      </details>
    </li>)}</ol>}
    <p role="status">{notice}</p>
    <XiIndividualVoice/>
    <XiCollectiveVoice/>
    <XiRightFitAdvisory/>
    <XiReplyHandoff/>
    <XiIdentityRehearsal/>
    <XiGovernedRehearsal/>
  </details>;
}
