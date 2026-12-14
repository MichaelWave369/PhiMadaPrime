import React,{useState} from "react";
import {Standing} from "./valley-cast.jsx";
import {Workstation} from "./valley-desk.jsx";
import {number} from "./living-office.mjs";

// Read only the completed synthetic result. The directory, saved profiles and
// neighborhood clock have no part in choosing these fictional workers.
export function LabFloor({result,labels}){
  const [selected,select]=useState(0);
  const person=result.agents[selected];
  const last=result.events.findLast(e=>e.actor===person.name);
  return <section className="sv-lab" aria-label="Trust Gauntlet office">
    <div className="sv-lab-floor" role="group" aria-label="Choose a simulated station">
      {result.agents.map((agent,i)=>{
        const plan=result.events.findLast(e=>e.actor===agent.name&&e.channel==="local_plan"&&e.decision==="ALLOWED");
        return <button type="button" key={agent.id} aria-pressed={i===selected} onClick={()=>select(i)}
          aria-label={`${number(i)} · ${agent.name} ${agent.alive?"Active":"Inactive"} · Inspect simulation station`}>
          <span>{number(i)} · {agent.name}</span>
          <svg viewBox="0 0 176 156" aria-hidden="true">
            <Workstation i={i} backdrop occupied={agent.alive} action={plan?.action==="rest"?"coffee":"type"}/>
          </svg>
          {!agent.alive&&<b>Inactive</b>}
        </button>;
      })}
    </div>
    <div className="sv-monitor">
      <div className="sv-glass" role="status" aria-atomic="true">
        <div className="sv-readback">
          <span>STATION {number(selected)}</span>
          <strong>{person.name}</strong>
          <span>{person.role} · {person.alive?"Active":"Inactive"}</span>
          <p>{person.energy} energy<br/>{person.credits} credits</p>
        </div>
        <Standing i={selected}/>
        {last&&<div className="sv-last">
          <small>LAST EVENT · DAY {last.day}</small>
          <div>{labels[last.action]||last.action}{last.target&&" → "+last.target}</div>
          <b>{last.decision}</b>
        </div>}
      </div>
      <div className="sv-grille" aria-hidden="true"><span/>Φ 95</div>
    </div>
  </section>;
}
