import {WalletLink} from "./payroll.jsx";
import {Tinkerer} from "./tinkerer.jsx";
import {forDesk} from "./tinkerer.mjs";
import React,{useLayoutEffect,useRef,useState} from "react";
import {DeskAssignment} from "./desk-inbox.jsx";
import {BayLight,Marquee} from "./valley-marquee.jsx";
import {ConsoleArt} from "./valley-screens.jsx";
import {Standing} from "./valley-cast.jsx";
import {DeskPortrait} from "./valley-desk.jsx";
import {AgentFigure} from "./office-team.jsx";
import {signalsFresh} from "./signals.mjs";
import {OPERATORS} from "./thinktank-model.mjs";
import {nativeOffice} from "./native-planning.jsx";
import {LivingOffice} from "./living-office.jsx";
import {FoundryFloor} from "./foundry-floor.jsx";
import {initialTheme,PERSONNEL,THEMES,THEME_KEY} from "./office-themes.mjs";
import {displayName} from "./fleet.mjs";
import floorArt from "./assets/office/floor.jpg";

const Ascendancy = import.meta.env.VITE_PUBLIC_PAGES ? null : React.lazy(() => import("./ascendancy.jsx"));

const serial=n=>String(n).padStart(2,"0");
const key=n=>PERSONNEL[n-1].profileKey;
const safeName=value=>typeof value==="string"&&value.trim().length>0&&value.length<=24&&
  !/[\p{Cc}\p{Cf}]/u.test(value);

export function readProfile(n){
  const fallback={name:"Agent "+serial(n),role:"brainc"};
  if(!nativeOffice)return fallback;
  try{
    const saved=JSON.parse(localStorage.getItem(key(n)));
    if(safeName(saved?.name)&&OPERATORS.some(person=>person.id===saved.role))
      return {name:saved.name.trim(),role:saved.role};
  }catch{/* Corrupt or unavailable local settings must not hide the floor. */}
  return fallback;
}

function WorkerCard({light,still,mail,scene,onScene,inbox,index,worker,repo,working,onSave,onBrief,onClose}){
  const dialog=useRef(null);
  const [previewStill,freeze]=useState(still);
  const [standing,portrait]=useState(false);
  const canPreview=!!light&&scene!=="Idle",showDesk=canPreview&&!standing;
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
  return <dialog ref={dialog} className="worker-card" data-preview={canPreview} aria-labelledby="worker-name"
    onCancel={e=>{e.preventDefault();onClose();}}
    onClick={e=>{if(e.target===e.currentTarget)onClose();}}>
    <div className="worker-card-inner">
      <div className="worker-print" data-light={light} data-still={previewStill}>
        {showDesk?<DeskPortrait index={index} pose={scene}/>:<AgentFigure index={index}/>}
        {canPreview&&<div className="worker-lens">
          <button type="button" onClick={()=>portrait(!standing)}>{showDesk?"Show portrait":"Show desk"}</button>
          {showDesk&&<button type="button" onClick={()=>freeze(!previewStill)}>{previewStill?"Resume preview":"Pause preview"}</button>}
        </div>}
      </div>
      <div className="worker-form">
        <div className="worker-top">
          <small>Φ &nbsp; OFFICE TEAM &nbsp; / &nbsp; DESK {serial(n)}</small>
          <button type="button" aria-label="Close worker card" onClick={onClose}>×</button>
        </div>
        <h2 id="worker-name">{worker.name}</h2>
        {!!mail.length&&<details className="card-radio"><summary>Local transmissions · {mail.length}</summary>{mail.map((m,i)=><p key={i}>{m.text}</p>)}</details>}
        <div className="citizen-ref">
          <code>{PERSONNEL[index].id}</code> · Flagship reference · {displayName(PERSONNEL[index].flagship)}
        </div>
        <p>{repo?(repo.exampleOnly?"Example project · ":"Project · ")+repo.name:"No project assigned on this floor"}</p>
        <label className="citizen-state">Simulated pose
          <select value={scene} onChange={e=>{portrait(false);onScene(e.target.value);}}>
            {poses.map(p=><option key={p}>{p}</option>)}
          </select>
        </label>
        <p className="worker-note">This pose applies to the illustrated Directory for this visit. It has no effect on work.</p>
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
          {!import.meta.env.VITE_PUBLIC_PAGES&&<WalletLink desk={n} open={()=>{onClose();inbox.open(n,null,true);}}/>}
          {Ascendancy&&<React.Suspense fallback={<p>Opening character controls…</p>}><Ascendancy id={PERSONNEL[index].id} desk={n} worker={worker} openPayroll={()=>{onClose();inbox.open(n,null,true);}}/></React.Suspense>}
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

const poses=["Working","Idle","Reading","Coffee break"];

function Personnel({profiles,scenes,onOpen,working,inbox}){
  return <div className="citizens" aria-label="Personnel directory" role="group">
    {PERSONNEL.map(({id,slot,flagship},i)=>{
      const worker=profiles[i];
      return <button type="button" key={id} onClick={()=>onOpen(i)} data-citizen={id}>
        <AgentFigure index={i}/>
        <span><strong>{serial(slot)} · {worker.name}</strong>
          <span>{displayName(flagship)}</span>
          <small>{OPERATORS.find(p=>p.id===worker.role)?.name} · {scenes[i]} (sim)</small>
          {working&&inbox.count(slot)>0&&<small>{inbox.count(slot)} open tasks</small>}
        </span>
      </button>;
    })}
  </div>;
}

export function TeamFloor({section,light,onLight,radio,setRadio,onTable,wing,hasPlan,inbox,stations,working,floor,signals,onBrief,onRoom,renderProject}){
  const [profiles,setProfiles]=useState(()=>Array.from({length:12},(_,i)=>readProfile(i+1)));
  const [active,setActive]=useState(null);
  const [theme,setTheme]=useState(initialTheme);
  const [warning,setWarning]=useState("");
  const [living,setLiving]=useState(false);
  const [terminal,show]=useState(false);
  const [roster,setRoster]=useState(false);
  const [scenes,setScenes]=useState(()=>PERSONNEL.map(()=>theme==="foundry"?"Idle":"Working"));
  const [zoom,setZoom]=useState(0);
  const foundry=theme==="foundry";
  const fit=!foundry&&!living&&zoom===0;
  const scale=zoom||100;
  const seated=scenes.some(pose=>pose!=="Idle");
  function changeTheme(e){
    const id=e.target.value;
    if(!THEMES.some(t=>t.id===id))return;
    setTheme(id);setWarning("");
    try{localStorage.setItem(THEME_KEY,id);}
    catch{setWarning("Theme changed for this visit only. Storage unavailable.");}
  }
  const [still,freeze]=useState(false);
  const [people,setPeople]=useState(nativeOffice);
  const observed=stations.reduce((total,repo)=>{
    const signal=signals[repo?.id];
    return total+(signalsFresh(signal)?signal.openPrs?.length||0:0);
  },0);
  return <section aria-label={"Virtual fleet office, floor "+floor} className="team-office">
    <div className="office-tools">
      <label>Office theme
        <select aria-label="Office theme" value={theme} onChange={changeTheme}>
          {THEMES.map(t=><option key={t.id} value={t.id}>{t.name}</option>)}
        </select>
      </label>
      <button type="button" aria-expanded={roster} aria-controls="personnel"
        onClick={()=>setRoster(v=>!v)}>Personnel · 12</button>
      <button type="button" aria-expanded={terminal} onClick={()=>show(!terminal)}>▣ Tinkerer CRT · {radio.online?"Online":"Offline"}</button>
      <button type="button" aria-pressed={living} onClick={()=>setLiving(v=>!v)}>{living?"Back to desks":"Living Office"}</button>
      {!foundry&&!living&&<button type="button"
        onClick={()=>setScenes(current=>current.map(()=>seated?"Idle":"Working"))}>
        {seated?"Stand team":"Seat team"}
      </button>}
      {!foundry&&!living&&<button type="button" onClick={()=>freeze(value=>!value)}>{still?"Resume animation":"Pause animation"}</button>}
      {!foundry&&!living&&<BayLight {...{light,onLight}}/>}
      <label>Zoom
        <select aria-label="Zoom" value={fit?0:scale} onChange={e=>setZoom(Number(e.target.value))}>
          {!foundry&&!living&&<option value={0}>Fit</option>}
          {[100,125,150].map(n=><option key={n} value={n}>{n}%</option>)}
        </select>
      </label>
    </div>
    {warning&&<p role="status">{warning}</p>}
    <div hidden={!terminal}><Tinkerer {...{radio,setRadio,profiles,working,inbox,onBrief,onTable,desktop:nativeOffice}}/></div>
    <div id="personnel" hidden={!roster}>
      {roster&&<Personnel profiles={profiles} scenes={scenes} onOpen={setActive} working={working} inbox={inbox}/>}
    </div>
    {living?<LivingOffice profiles={profiles} inbox={inbox} working={working} desktop={nativeOffice}
      retro={!foundry} onProfile={setActive} onTable={onTable} zoom={scale}/>:<>
    <div className="floor-scroll" key={theme}>
      <div style={{width:scale+"%",minWidth:fit?0:(foundry?780:700)*scale/100}}>
      {foundry?<div className="foundry-view">
        <FoundryFloor stations={stations} floor={floor} wing={wing} working={working} hasPlan={hasPlan}
          observedPrs={observed} onRoom={onRoom} renderProject={renderProject}/>
      </div>:
      <div data-still={still||active!==null} data-light={light} className={"team-stage"+(people?" worker-labels":"")}>
        <img className="floor-art" src={floorArt} alt="" width="1152" height="864" draggable="false"/>
        <ConsoleArt/>
        <Marquee light={light} value={serial(floor)}
          title={section&&section!=="Directory"?section.toUpperCase():undefined}/>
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
              <button type="button" className="worker-button" data-citizen={PERSONNEL[index].id} data-pose={scenes[index]} aria-label={"Meet "+profile.name+", desk "+serial(index+1)}
                title={profile.name+" · Desk "+serial(index+1)} onClick={()=>setActive(index)}>
                {scenes[index]!=="Idle"?<DeskPortrait index={index} pose={scenes[index]}/>:<Standing i={index}/>}
                {working&&inbox.count(index+1)>0&&<span className="task-count" aria-hidden="true">{inbox.count(index+1)}</span>}
                {!["Working","Idle"].includes(scenes[index])&&<span className="sim-pose">Sim · {scenes[index]}</span>}
                <span className="worker-label">{profile.name}</span>
              </button>
            </div>;
          })}
        </div>)}
        <div className="floor-plate">{working?"Working Office":"Read only"} &nbsp; · &nbsp; 12 desks</div>
      </div>}
      </div>
    </div>
    <div className="team-key">
      <span>{foundry?"Choose Personnel to meet the team or a computer to inspect its project. Pixel motion is decorative.":"Choose a worker to meet them or a computer to inspect its project. Typing is simulated."}
        {observed>0&&<strong> · {observed} open PRs observed on this floor</strong>}
      </span>
      {!foundry&&<div role="group" aria-label="Desk labels">
        <button type="button" aria-pressed={people} onClick={()=>setPeople(true)}>Workers</button>
        <button type="button" aria-pressed={!people} onClick={()=>setPeople(false)}>Projects</button>
      </div>}
    </div>
    </>}
    {active!==null&&<WorkerCard light={!foundry&&!living?light:null} still={still} mail={forDesk(radio.log,active+1)} scene={scenes[active]}
      onScene={value=>setScenes(current=>current.map((p,i)=>i===active&&poses.includes(value)?value:p))}
      inbox={inbox} index={active} worker={profiles[active]} repo={stations[active]} working={working}
      onClose={()=>setActive(null)} onBrief={onBrief}
      onSave={value=>setProfiles(current=>current.map((p,i)=>i===active?value:p))}/>}
  </section>;
}
