import React,{useEffect,useRef,useState} from "react";
import fixture from "./fixtures/xi-addressing-v1.json?raw";
import {PLAN_KEY} from "./xi-formation.mjs";
import {COLLECTIVE_KEY} from "./xi-collective.mjs";
import {HANDOFF_KEY} from "./xi-handoff.mjs";
import {GOVERNANCE_KEY,appendXiGovernance,currentGovernancePackets,readXiGovernance,sessionActions} from "./xi-governance.mjs";

const textStyle={whiteSpace:"pre-wrap",overflowWrap:"anywhere"};
const fields={raw:GOVERNANCE_KEY,handoffRaw:HANDOFF_KEY,collectiveRaw:COLLECTIVE_KEY,plansRaw:PLAN_KEY};
const readInputs=()=>Object.fromEntries(Object.entries(fields).map(([k,v])=>[k,localStorage.getItem(v)]));
const labels={open:"Open synthetic session",approve:"Approve one synthetic reservation",decline:"Decline synthetic proposal",
  reserve:"Record synthetic reservation",expire:"Record expired rehearsal approval",revoke:"Revoke unused rehearsal approval",
  stop:"Stop this rehearsal",observe_fixture:"Record simulated observation",refuse_fixture:"Record simulated refusal",
  record_unknown:"Record uncertain outcome"};
const phases={proposed:"Awaiting local rehearsal decision",approved:"One unused local rehearsal approval",
  expired:"Expired",reserved:"Reserved: unresolved. Nothing can run or resume.",revoked:"Revoked",stopped:"Stopped",declined:"Declined",
  uncertain_hold:"Uncertain hold: no retry or replacement.",simulated_observed:"Simulated observation only",simulated_refused:"Simulated refusal only"};

export function XiGovernedRehearsal(){
  const [loaded,show]=useState(null),[selected,pick]=useState(""),[checked,confirm]=useState(false);
  const [notice,say]=useState(""),[busy,lock]=useState(false);
  const alive=useRef(false),pending=useRef(false),epoch=useRef(0);
  useEffect(()=>{
    alive.current=true;
    const stale=e=>{if(e.key===null||Object.values(fields).includes(e.key)){
      epoch.current++;show(null);pick("");confirm(false);say("Rehearsal evidence changed. Read again.");
    }};
    window.addEventListener("storage",stale);
    return ()=>{alive.current=false;epoch.current++;window.removeEventListener("storage",stale);};
  },[]);
  const run=fn=>async e=>{
    if(!e.nativeEvent.isTrusted||pending.current)return;
    const version=++epoch.current,active=()=>alive.current&&epoch.current===version;
    pending.current=true;lock(true);say("");
    try{await fn(active);}catch(err){if(active()){confirm(false);say(String(err));}}
    finally{pending.current=false;if(alive.current)lock(false);}
  };
  async function load(active,retained=false){
    if(!retained){show(null);pick("");}
    confirm(false);
    const inputs=readInputs(),data=await readXiGovernance({...inputs,fixture});
    if(active()&&JSON.stringify(readInputs())!==JSON.stringify(inputs))throw Error("Rehearsal evidence changed. Read again.");
    if(active()){show({...data,inputs});say(retained?"Rehearsal record saved. No external action occurred.":"Governed rehearsal ledger verified.");}
  }
  async function apply(action,active){
    if(!checked||!navigator.locks)throw Error("Confirm this exact rehearsal action and use exclusive local storage.");
    await navigator.locks.request(GOVERNANCE_KEY,async()=>{
      await appendXiGovernance({...loaded.inputs,store:localStorage,fixture,packetPin:selected,action,now:Date.now,active});
      if(active())await load(active,true);
    });
  }
  const eligible=loaded?currentGovernancePackets(loaded.data):[];
  const sessions=loaded?.sessions??[];
  const choices=new Map([...eligible.map(x=>x.packet),...sessions.map(x=>x.packet)].map(p=>[p.sha256,p]));
  const packet=choices.get(selected),session=sessions.find(s=>s.packet.sha256===selected);
  const fresh=eligible.some(x=>x.packet.sha256===selected);
  const options=session?sessionActions(session,Date.now(),fresh):packet&&fresh&&
    !sessions.some(s=>s.target===packet.body.shape_only.reply_to)?["open"]:[];
  return <details>
    <summary>Governed Collaboration · offline rehearsal</summary>
    <p>Use a retained XI07 fixture packet to rehearse one local decision and one reservation. The simulator never sends, starts a worker or grants live authority. XI08 did not establish a live identity.</p>
    <fieldset disabled={busy}>
      <button type="button" onClick={run(load)}>Read governed rehearsal</button>
      {loaded&&!choices.size&&<p>Retain an exact current XI07 packet before starting.</p>}
      {choices.size>0&&<label>Governed rehearsal packet<select value={selected} onChange={e=>{pick(e.target.value);confirm(false);say("");}}>
        <option value="">Choose a synthetic packet</option>
        {[...choices.values()].map(p=><option key={p.sha256} value={p.sha256}>
          Fixture target {p.body.shape_only.reply_to} · {p.sha256.slice(0,12)}
        </option>)}
      </select></label>}
      {packet&&<section aria-label="Exact governed rehearsal scope">
        <p>Fixture target {packet.body.shape_only.reply_to} · authority none</p>
        <pre style={textStyle}>{packet.body.shape_only.text}</pre>
        <p>Packet SHA-256 <code style={textStyle}>{packet.sha256}</code></p>
        <p>{session?phases[session.phase]:options.length?"Ready to open a synthetic rehearsal.":"Existing session blocks a replacement."}</p>
        {session?.phase==="approved"&&<p>Local approval expires at {new Date(session.expires_ms).toISOString()}.</p>}
        {session&&!fresh&&<p>XI07 review is now historical. Approval and reservation are blocked.</p>}
        {options.length>0&&<>
          <label><input type="checkbox" checked={checked} onChange={e=>confirm(e.target.checked)}/> Record one rehearsal action for this exact packet</label>
          {options.map(action=><button key={action} type="button" disabled={!checked} onClick={run(active=>apply(action,active))}>
            {labels[action]}
          </button>)}
        </>}
      </section>}
    </fieldset>
    {loaded?.rows.length>0&&<ol aria-label="Verified governed rehearsal log">{loaded.rows.map(r=><li key={r.sha256}>
      <details><summary>{labels[r.record.action]} · {r.sha256.slice(0,12)}</summary>
        <pre style={textStyle}>{JSON.stringify(r,null,2)}</pre>
      </details>
    </li>)}</ol>}
    <p role="status">{notice}</p>
  </details>;
}
