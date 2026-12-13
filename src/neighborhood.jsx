import {Director} from "./director.jsx";
import {Research} from "./research.jsx";
import {Pub} from "./pub.jsx";
import {pub} from "./pub.mjs";
import React,{useEffect,useRef,useState} from "react";
import {readProfile} from "./team-desk.jsx";
import {AgentFigure} from "./office-team.jsx";
import {key,decode,fresh,advance,edit,homesAt,clock,colors,hobbies,locate,publicPlaces,point,ids} from "./neighborhood.mjs";
import "./neighborhood.css";

export function WorldHub({children,working,onReview}){
  const [town,set]=useState(false);
  const [lab,open]=useState(false);
  const [tv,tune]=useState(false);
  return <><div className="town-nav">
    <button aria-pressed={!tv&&!town&&!lab} onClick={()=>{tune(false);open(false);set(false);}}>Trust Gauntlet</button>
    <button aria-pressed={!tv&&town&&!lab} onClick={()=>{tune(false);open(false);set(true);}}>Neighborhood</button>
    <button aria-pressed={!tv&&lab} onClick={()=>{tune(false);open(true);}}>ΦFoundry</button>
    <button aria-pressed={tv} onClick={()=>tune(true)}>Director Mode</button>
  </div>{tv?<Director read={read}/>:lab?(working?<Research profiles={ids.map((_,i)=>readProfile(i+1))} onReview={onReview}/>:
    <p>Enable Working Office in the Windows desktop app to review and authorize local ΦFoundry experiments.</p>):town?<Town working={working}/>:children}</>;
}

function read(){
  try{
    const raw=localStorage.getItem(key);
    return {raw,world:decode(raw)};
  }catch{return {world:fresh(),error:"Storage unavailable or invalid. Temporary preview only. Existing data preserved."};}
}
const label=id=>ids.includes(id)?"Home "+(ids.indexOf(id)+1):id;
function MapView({homes,people,index,choose,night,place,visit}){
  const selected=people[index];
  return <div className="borough-scroll" role="region" aria-label="Neighborhood map" tabIndex={0}>
    <div className={"borough"+(night?" night":"")}>
      <svg viewBox="0 0 960 440" aria-hidden="true">
        <defs><pattern id="trees05" width="160" height="220" patternUnits="userSpaceOnUse">
          <path d="M14 65v18m134 70v18" stroke="#563b37" strokeWidth="7"/>
          <path d="M1 70l13 -39 14 39M135 157l13 -39 12 39" fill="#285c51"/>
          <path d="M9 104h10m110 -10h8" stroke="#c8cf86" strokeWidth="4"/>
        </pattern></defs>
        <rect width="960" height="440" fill="url(#trees05)"/>
        {ids.slice(0,6).map((id,i)=><path key={id} d={`M${80+i*160} 100v240`} stroke="#c7b993" strokeWidth="18"/>)}
        <path d="M0 220H960" stroke="#bcb299" strokeWidth="62"/>
        <path d="M0 220H960" stroke="#454454" strokeWidth="50"/>
        <path d="M0 220H960" stroke="#ffd385" strokeDasharray="16 13" strokeWidth="3"/>
        {selected.moving&&<polyline points={selected.path.join(" ")} fill="none" stroke="#ffe480" strokeWidth="5"/>}
        {homes.map(({id,roof,hobby},i)=>{
          const [x,y]=point(id);
          return <g key={id} transform={`translate(${x} ${y-(i<6?33:-8)})`} stroke="#352938" strokeWidth="3">
            <rect x="-42" y="-17" width="84" height="52" fill="#f2d09d"/>
            <path d="M-53 -12L-24 -44H28L53 -12Z" fill={colors[roof]}/>
            <path d="M-10 35V3h20v32" fill="#674250"/>
            {[-34,18].map(a=><rect key={a} x={a} y="1" width="16" height="18" fill={night?"#ffe48e":"#719aa7"}/>)}
            <text y="-19" textAnchor="middle" stroke="none" fill="#191624" fontWeight="bold" fontSize="18">{["♫","▤","✿"][hobby]}</text>
          </g>;
        })}
      </svg>
      {people.map((p,i)=><button key={p.id} aria-pressed={index===i} onClick={()=>choose(i)}
        style={{left:(i%6+.5)*100/6+"%",top:i<6?"24%":"66%"}}>Home {i+1} · {p.moving?"→":p.to===p.id?"In":"Out"}</button>)}
      {publicPlaces.map(stop=><button key={stop} aria-pressed={place===stop} onClick={()=>visit(place===stop?null:stop)}
        style={{left:point(stop)[0]/9.6+"%",top:"36%"}}>{stop===pub?"Pub":stop} · {people.filter(p=>!p.moving&&p.to===stop).length}</button>)}
      <svg className="traffic" viewBox="0 0 960 440" aria-hidden="true">
        {people.map((p,i)=>p.moving&&<g key={p.id} transform={`translate(${p.pos[0]} ${p.pos[1]+(i%2?9:-9)})`}>
          <rect x="-15" y="-10" width="30" height="20" rx="6" stroke="#201f32" strokeWidth="2" fill={index===i?"#ffd167":"#f0d5bd"}/>
          <text y="5" textAnchor="middle" fontSize="14" fontWeight="bold" fill="#201f32">{i+1}</text>
        </g>)}
      </svg>
    </div>
  </div>;
}
function Town({working}){
  const [initial]=useState(read),raw=useRef(initial.raw);
  const [world,set]=useState(initial.world),[error,warn]=useState(initial.error);
  const [speed,rate]=useState(1),[running,run]=useState(false),[cursor,seek]=useState(null);
  const [place,visit]=useState(null);
  const [index,choose]=useState(0),[confirm,ask]=useState(false),[seed,input]=useState(String(world.seed));
  const replay=cursor!==null,minute=cursor??world.minute,homes=homesAt(world,minute);
  const people=homes.map(h=>locate(h,minute,world.seed,world.club.start)),p=people[index],home=homes[index];
  const visitors=people.map((x,i)=>({...x,i})).filter(x=>x.to===place);
  const [profiles]=useState(()=>ids.map((_,i)=>readProfile(i+1)));
  useEffect(()=>{
    if(error||world===initial.world)return;
    try{
      if(localStorage.getItem(key)!==raw.current)throw Error();
      const next=JSON.stringify(world);
      localStorage.setItem(key,next);raw.current=next;
    }catch{run(false);warn("Save conflict or storage failure. Changes are temporary. Reload before continuing.");}
  },[world,error,initial]);
  useEffect(()=>{
    if(!running)return;
    const timer=setInterval(()=>{
      if(document.hidden)return;
      if(replay)seek(t=>Math.min(world.minute,t+speed));
      else set(s=>advance(s,speed));
    },1000);
    return ()=>clearInterval(timer);
  },[running,replay,speed,world.minute]);
  useEffect(()=>{if(replay&&minute===world.minute)run(false);},[replay,minute,world.minute]);
  const earliest=Math.max(360,world.minute-1440);
  function customize(change){set(s=>edit(s,{...home,...change}));}
  return <section className="town" aria-label="Persistent neighborhood">
    <small>Φ WORLD / FICTIONAL CLOCK · {replay?"REPLAY":running?"RUNNING":"PAUSED"}</small>
    <div className="town-nav">
      <h2>Day {1+Math.floor(minute/1440)} · {clock(minute)}</h2>
      <button disabled={replay&&minute===world.minute} onClick={()=>run(!running)}>{running?"Pause clock":"Play clock"}</button>
      <select aria-label="Minutes per second" value={speed} onChange={e=>rate(+e.target.value)}>
        {[1,5,30,60].map(n=><option key={n} value={n}>{n} min / sec</option>)}
      </select>
      {!replay&&[5,60].map(n=><button key={n} onClick={()=>set(s=>advance(s,n))}>+{n} min</button>)}
      <button disabled={world.minute===earliest} onClick={()=>{run(false);seek(replay?null:earliest);}}>{replay?"Exit replay":"Replay day"}</button>
    </div>
    {replay&&<label>Last 24 simulated hours <input aria-label="Replay minute" type="range" min={earliest} max={world.minute} value={minute} onChange={e=>{run(false);seek(+e.target.value);}}/></label>}
    {error?<p role="alert">{error}</p>:<p>Local autosave · seed {world.seed}. Leaving pauses time. No model calls or real task changes.</p>}
    <button aria-expanded={place===pub} onClick={()=>visit(place===pub?null:pub)}>The Stack Overflow</button>
    <MapView {...{homes,people,index,choose,place,visit}} night={minute%1440<360||minute%1440>=1080}/>
    <div className="town-nav">
      {place&&<div className="town-stop"><strong>{place}</strong>
        {visitors.length===0?" · Empty":visitors.map(x=><button key={x.id} onClick={()=>choose(x.i)}>
          {profiles[x.i].name} · {x.moving?"Arriving":x.activity}</button>)}
        <button onClick={()=>visit(null)}>Close stop</button>
      </div>}
      <div className="town-person"><AgentFigure index={index}/></div>
      <div><strong>{profiles[index].name} · Home {index+1}</strong>
        <p>{p.moving?label(p.from)+" → ":""}{label(p.to)} · {p.activity}</p>
        <small>Next routine at {clock(p.next)} · {people.filter(x=>x.moving).length} traveling</small>
        {!replay&&<div><button onClick={()=>{run(false);set(s=>advance(s,p.next-minute%1440));}}>Jump to next routine</button></div>}</div>
      <fieldset disabled={replay||world.events.length>=96}>
        <legend>Residence &amp; routine</legend>
        <label>Roof <select value={home.roof} onChange={e=>customize({roof:+e.target.value})}>
          {["Clay","Blue","Sage","Lilac","Gold"].map((v,i)=><option key={v} value={i}>{v}</option>)}</select></label>
        <label>Hobby <select value={home.hobby} onChange={e=>customize({hobby:+e.target.value})}>
          {hobbies.map((v,i)=><option key={v} value={i}>{v}</option>)}</select></label>
        <label>Commute <select value={home.shift} onChange={e=>customize({shift:+e.target.value})}>
          <option value="-30">Early</option><option value="0">Standard</option><option value="30">Late</option></select></label>
      </fieldset>
    </div>
    {place===pub&&<Pub {...{working,world,set,minute,index,choose,profiles,replay,run}}/>}
    {world.events.length>=96&&<p>96 edits retained. Advance time to free older edits.</p>}
    <details><summary>Scenario settings</summary>
      <label>New seed <input type="number" min="1" max="999999" value={seed} onChange={e=>input(e.target.value)}/></label>
      <button disabled={replay||!!error} onClick={()=>{run(false);ask(true);}}>Reset neighborhood</button>
      {confirm&&<div>Replace all fictional home settings and replay?
        <button disabled={replay||!!error||!/^[1-9]\d{0,5}$/.test(seed)} onClick={()=>{run(false);set({...fresh(),seed:+seed});ask(false);}}>Confirm reset</button>
        <button onClick={()=>ask(false)}>Cancel</button></div>}
    </details>
  </section>;
}
