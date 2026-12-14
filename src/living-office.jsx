import React,{useEffect,useId,useReducer,useState} from "react";
import {CloseUp,ValleyHeadquarters} from "./valley-headquarters.jsx";
import {Studio} from "./valley-studio.jsx";
import {Headquarters} from "./headquarters.jsx";
import {byId,deskSignal,freeSeat,number,ROOMS,simulation,start} from "./living-office.mjs";
import {AgentFigure} from "./office-team.jsx";
import {OfficeMonitor} from "./office-monitor.jsx";
import "./living-office.css";

const descriptions={
  office:"Select a worker, then choose a room on the map. Choose Main office to return to their desk.",
  conference:"Four fictional seats. Only the Round Table controls can request real turns or record decisions.",
  break:"Coffee, vending machines and the only couch that survived the last office move.",
  patio:"Fresh air on the terrace. No work is dispatched here.",
  lunch:"Two sides of one table. The automatic rotation includes staggered lunches.",
  bath:"One private stall. Only the door indicator is shown during a visit.",
  garage:"Two service bays. Each vehicle carries its worker’s number and color.",
  parking:"Two spaces for arrivals and departures. Select Main office to walk back.",
  server:"The illustrated rack is decorative. Actual readings require a separate local monitor request."
};
const status=p=>p.path.length?"Walking to "+byId(p.room).name:byId(p.room).pose;
const position=p=>byId(p.room).name+" · "+(p.path.length?"In transit":byId(p.room).pose);

export function LivingOffice({profiles,inbox,working,desktop,onProfile,onTable,zoom,retro}){
  const sceneId=useId();
  const [state,dispatch]=useReducer(simulation,null,start);
  const [index,select]=useState(0),[message,say]=useState("");
  const [big,enlarge]=useState(false);
  const [paused,pause]=useState(false);
  const [reduce,setReduce]=useState(()=>matchMedia("(prefers-reduced-motion: reduce)").matches);
  const [hidden,hide]=useState(document.hidden);
  const [view,inspect]=useState("office");
  const active=state.people[index],room=byId(view);
  const seats=state.people.flatMap((p,i)=>p.room===view?[{...p,i}]:[]);
  const needsTime=state.rotation||state.people.some(p=>p.path.length||p.returnAt!=null);
  const signals=profiles.map((_,i)=>working&&!inbox.error&&!inbox.busy?deskSignal(inbox.tasks,i+1):null);
  const lamp=signals[index];

  useEffect(()=>{
    const query=matchMedia("(prefers-reduced-motion: reduce)");
    const motion=()=>setReduce(query.matches),visibility=()=>hide(document.hidden);
    query.addEventListener("change",motion);document.addEventListener("visibilitychange",visibility);
    return ()=>{query.removeEventListener("change",motion);document.removeEventListener("visibilitychange",visibility);};
  },[]);
  useEffect(()=>{
    if(!needsTime||paused||hidden||reduce)return;
    const timer=setInterval(()=>dispatch({type:"step"}),65);
    return ()=>clearInterval(timer);
  },[needsTime,paused,hidden,reduce]);
  useEffect(()=>{if(reduce)dispatch({type:"settle"});},[reduce]);

  function choose(i){
    select(i);inspect(state.people[i].room);say("");
  }
  function profileTarget(i,x,y,w,h,kind){
    const title=kind+" "+number(i)+" · "+profiles[i].name;
    return <button type="button" className="hq-target" key={kind+i}
      title={title} aria-label={title}
      style={{left:x/11+"%",top:y/5.52+"%",width:w/11+"%",height:h/5.52+"%"}}
      onClick={()=>{choose(i);onProfile(i);}}/>;
  }
  function visit(id){
    inspect(id);say("");
    if(active.room===id)return;
    if(active.path.length){say("Let this walk finish before choosing another destination.");return;}
    if(freeSeat(state,index,id)<0){say("Room full. Choose another destination.");return;}
    dispatch({type:"move",index,room:id,instant:reduce});
    if(paused&&!reduce)say("Route reserved. Resume to start walking.");
  }
  return <section className={retro?"hq valley-hq":"hq"} data-still={paused||hidden||reduce} aria-label="Living Office headquarters">
    <header>
      <div><small>{retro?"SILICON VALLEY 1995":"FOUNDRY"} &nbsp; / &nbsp; SIMULATION</small><h3>Living Office</h3></div>
      <div className="hq-actions">
        {!reduce&&<>
          <button type="button" aria-pressed={state.rotation} onClick={()=>dispatch({type:"rotate"})}>Break rotation {state.rotation?"on":"off"}</button>
          <button type="button" onClick={()=>pause(!paused)}>{paused?"Resume walks":"Pause walks"}</button>
        </>}
        <button type="button" onClick={()=>{dispatch({type:"reset"});pause(false);inspect("office");say("Simulation reset. Tasks unchanged.");}}>Reset scene</button>
      </div>
    </header>
    <div className="hq-picker" data-expanded={retro&&big}>
      {retro?<div className="sv-viewfinder">
        {active.path.length||active.room==="bath"?<CloseUp p={active} sceneId={sceneId}/>:
          <Studio i={index} room={active.room} bench={!(["break","patio"].includes(active.room)&&active.seat===2)}/>}
      </div>:<AgentFigure index={index}/>}
      <label>Worker
        <select aria-label="Map worker" value={index} onChange={e=>choose(Number(e.target.value))}>
          {profiles.map((worker,i)=><option key={i} value={i}>{number(i)} · {worker.name}</option>)}
        </select>
      </label>
      <div><small>FICTIONAL ACTIVITY</small><strong aria-live="polite">{position(active)}</strong></div>
      <div className="hq-actions">
        {retro&&<button type="button" aria-pressed={big} onClick={()=>enlarge(v=>!v)}>{big?"Shrink scene":"Expand scene"}</button>}
        <button type="button" onClick={()=>onProfile(index)}>Worker card</button>
      </div>
    </div>
    <p>Pick a worker, then choose a room. {reduce?"Reduced motion is on. Moves are instant.":"Break rotation sends one worker at a time and brings them back."}</p>
    <div className="hq-scroll" tabIndex={0} role="region" aria-label="Scrollable headquarters map">
      <div className="hq-stage" style={{width:zoom+"%",minWidth:880*zoom/100}}>
        {retro?<ValleyHeadquarters state={state} selected={index} signals={signals} sceneId={sceneId}/>:
          <Headquarters state={state} selected={index} signals={signals}/>}
        {ROOMS[0].seats.map(([x,y],i)=>profileTarget(i,x-33,y-66,67,76,"Desk"))}
        {state.people.map(({room,path,pos:[x,y]},i)=>{
          if(!path.length&&(room==="office"||room==="bath"))return null;
          return x<440&&y>=404?profileTarget(i,x-32,y-44,64,80,"Vehicle")
            :profileTarget(i,x-20,y-(retro?69:55),40,retro?80:64,"Worker");
        })}
        {ROOMS.map(r=><button type="button" key={r.id} aria-pressed={view===r.id}
          style={{left:(r.x+6)/11+"%",top:(r.y+5)/5.52+"%",width:(r.width-12)/11+"%"}}
          onClick={()=>visit(r.id)}>
          {r.name} <span aria-hidden="true">{state.people.filter(p=>p.room===r.id).length}/{r.seats.length}</span>
        </button>)}
      </div>
    </div>
    {message&&<p role="status">{message}</p>}
    <div className="hq-panels">
      <article>
        <small>ROOM · SIMULATED</small>
        <h4>{room.name}</h4>
        <p>{descriptions[view]}</p>
        <div className="hq-seats">
          {seats.sort((a,b)=>a.seat-b.seat).map(p=><button key={p.i} type="button" title={profiles[p.i].name+" · "+status(p)} aria-pressed={p.i===index}
            onClick={()=>choose(p.i)}>{view==="conference"?"Seat "+(p.seat+1)+" · ":""}{number(p.i)}{p.path.length?" →":""}</button>)}
          {!seats.length&&<span>Empty</span>}
        </div>
        {view==="conference"&&(desktop?<button type="button" className="hq-link" onClick={e=>{if(e.nativeEvent.isTrusted)onTable();}}>Open Round Table</button>:<p>Real sessions require the desktop app.</p>)}
        {view==="server"&&<>
          {desktop?<OfficeMonitor/>:<p>Local monitor unavailable in the web catalog.</p>}
          <p>GPU utilization, temperatures, storage activity, throughput, worker-to-model bindings and queue depth unavailable here.</p>
        </>}
      </article>
      <article className="hq-record">
        <small>INBOX SNAPSHOT · DESK {number(index)}</small>
        <h4>{!working?"Read only":inbox.error?"Inbox unavailable":inbox.busy||!inbox.board?"Waiting for inbox":lamp?.label??"No open task"}</h4>
        {lamp&&<p>Latest recorded update · {new Date(lamp.at).toLocaleString()}</p>}
        <p>Desk lights show saved activity · gold for open, coral for hold, mint for reply, violet for table, blue for review. A linked reply or review does not certify completion or live inference.</p>
        {working&&<button type="button" onClick={()=>inbox.open(index+1)}>Open desk inbox</button>}
      </article>
    </div>
    <p>Leaving resets the scene. Poses and typing are fictional. Only desk lights reflect saved inbox activity.</p>
  </section>;
}
