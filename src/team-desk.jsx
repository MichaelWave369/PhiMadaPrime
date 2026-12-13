import React,{useLayoutEffect,useRef,useState} from "react";
import {DeskAssignment} from "./desk-inbox.jsx";
import {AgentFigure} from "./office-team.jsx";
import {signalsFresh} from "./signals.mjs";
import {OPERATORS} from "./thinktank-model.mjs";
import {nativeOffice} from "./native-planning.jsx";
import floorArt from "./assets/office/floor.jpg";

const serial=n=>String(n).padStart(2,"0");
const key=n=>"phimada.desk-worker.v1."+n;
const safeName=value=>typeof value==="string"&&value.trim().length>0&&value.length<=24&&
  !/[\p{Cc}\p{Cf}]/u.test(value);

function readProfile(n){
  const fallback={name:"Agent "+serial(n),role:"brainc"};
  if(!nativeOffice)return fallback;
  try{
    const saved=JSON.parse(localStorage.getItem(key(n)));
    if(safeName(saved?.name)&&OPERATORS.some(person=>person.id===saved.role))
      return {name:saved.name.trim(),role:saved.role};
  }catch{/* Corrupt or unavailable local settings must not hide the floor. */}
  return fallback;
}

function WorkerCard({inbox,index,worker,repo,working,onSave,onBrief,onClose}){
  const dialog=useRef(null);
  const [name,setName]=useState(worker.name),[role,setRole]=useState(worker.role);
  const [brief,setBrief]=useState(""),[notice,setNotice]=useState("");
  useLayoutEffect(()=>{
    const node=dialog.current,opener=document.activeElement;
    node.showModal();
    return ()=>{node.close();if(opener?.isConnected)opener.focus({preventScroll:true});};
  },[]);
  const n=index+1;
  const changed=name.trim()!==worker.name||role!==worker.role;
  function save(e){
    if(!e.nativeEvent.isTrusted||!safeName(name))return;
    const profile={name:name.trim(),role};
    try{
      localStorage.setItem(key(n),JSON.stringify(profile));
      setName(profile.name);onSave(profile);setNotice("Saved on this device for desk "+serial(n)+".");
    }catch{setNotice("Could not save this profile. Local storage is unavailable.");}
  }
  return <dialog ref={dialog} className="worker-card" aria-labelledby="worker-name"
    onCancel={e=>{e.preventDefault();onClose();}}
    onClick={e=>{if(e.target===e.currentTarget)onClose();}}>
    <div className="worker-card-inner">
      <div className="worker-print"><AgentFigure index={index}/></div>
      <div className="worker-form">
        <div className="worker-top">
          <small>Φ &nbsp; OFFICE TEAM &nbsp; / &nbsp; DESK {serial(n)}</small>
          <button type="button" aria-label="Close worker card" onClick={onClose}>×</button>
        </div>
        <h2 id="worker-name">{worker.name}</h2>
        <p>{repo?(repo.exampleOnly?"Example project · ":"Project · ")+repo.name:"No project assigned on this floor"}</p>
        {nativeOffice?<><div className="worker-settings">
          <label>Worker name<input value={name} maxLength={24} autoComplete="off"
            onChange={e=>{setName(e.target.value);setNotice("");}}/></label>
          <label>ThinkTank role<select value={role} onChange={e=>{setRole(e.target.value);setNotice("");}}>
            {OPERATORS.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}
          </select></label>
        </div>
        <p className="worker-note">{OPERATORS.find(p=>p.id===role)?.scope}</p>
        <button type="button" disabled={!changed||!safeName(name)} onClick={save}>Save worker profile</button>
        <div role="status">{notice}</div>
        {working?<div className="worker-brief">
          <label>Local brief<textarea value={brief} rows={3} maxLength={8192}
            disabled={inbox.busy} onChange={e=>setBrief(e.target.value)} placeholder="What should we work on?"/></label>
          <DeskAssignment inbox={inbox} number={n} worker={worker} brief={brief} changed={changed} onClose={onClose}/>
          <button type="button" className="worker-go" disabled={!brief.trim()||changed||inbox.busy}
            onClick={e=>{if(e.nativeEvent.isTrusted)onBrief({role,idea:brief,desk:serial(n),worker:worker.name});}}>
            Open in Dream Desk
          </button>
          <p>{changed?"Save profile edits before continuing.":"Choose a model and send there. Only your brief and role are staged."}</p>
        </div>:<p>Switch on Working Office in the sidebar to prepare a local brief. No model is running from this card.</p>}</>:
        <p>Click the computer to inspect its project. Local briefs and worker settings are available in the desktop app.</p>}
      </div>
    </div>
  </dialog>;
}

export function TeamFloor({inbox,stations,working,floor,signals,onBrief,onRoom,renderProject}){
  const [profiles,setProfiles]=useState(()=>Array.from({length:12},(_,i)=>readProfile(i+1)));
  const [active,setActive]=useState(null);
  const [people,setPeople]=useState(nativeOffice);
  const observed=stations.reduce((total,repo)=>{
    const signal=signals[repo?.id];
    return total+(signalsFresh(signal)?signal.openPrs?.length||0:0);
  },0);
  return <section aria-label={"Virtual fleet office, floor "+floor} className="team-office">
    <div className="floor-scroll">
      <div className={"team-stage"+(people?" worker-labels":"")}>
        <img className="floor-art" src={floorArt} alt="" width="1152" height="864" draggable="false"/>
        <div className="wall-seal" aria-hidden="true">Φ</div>
        <div className="wall-title" aria-hidden="true">ΦMADA PRIME</div>
        <div className="wall-deck" aria-hidden="true"><small>DECK</small>{serial(floor)}</div>
        <div className="break-sign" aria-hidden="true">COFFEE</div>
        <button type="button" className="team-console" onClick={()=>onRoom("ThinkTank")} aria-label="Open ThinkTank from the central console">
          <span>ThinkTank</span>
        </button>
        <button type="button" className="team-arcade" onClick={()=>onRoom("Φ World")} aria-label="Open Φ World from the arcade">
          <span>Φ WORLD</span>
        </button>
        {[0,6].map(start=><div key={start} className={"desk-grid team-row row-"+start}>
          {profiles.slice(start,start+6).map((profile,i)=>{
            const index=start+i,repo=stations[index];
            return <div className="team-station" key={index}>
              {renderProject(repo,index)}
              <button type="button" className="worker-button" aria-label={"Meet "+profile.name+", desk "+serial(index+1)}
                title={profile.name+" · Desk "+serial(index+1)} onClick={()=>setActive(index)}>
                <AgentFigure index={index}/>
                {working&&inbox.count(index+1)>0&&<span className="task-count" aria-hidden="true">{inbox.count(index+1)}</span>}
                <span className="worker-label">{profile.name}</span>
              </button>
            </div>;
          })}
        </div>)}
        <div className="floor-plate">{working?"Working Office":"Read only"} &nbsp; · &nbsp; 12 desks</div>
      </div>
    </div>
    <div className="team-key">
      <span>Choose a worker to meet them or a computer to inspect its project.
        {observed>0&&<strong> · {observed} open PRs observed on this floor</strong>}
      </span>
      <div role="group" aria-label="Desk labels">
        <button type="button" aria-pressed={people} onClick={()=>setPeople(true)}>Workers</button>
        <button type="button" aria-pressed={!people} onClick={()=>setPeople(false)}>Projects</button>
      </div>
    </div>
    {active!==null&&<WorkerCard inbox={inbox} index={active} worker={profiles[active]} repo={stations[active]} working={working}
      onClose={()=>setActive(null)} onBrief={onBrief}
      onSave={value=>setProfiles(current=>current.map((p,i)=>i===active?value:p))}/>}
  </section>;
}
