import React from "react";
import {Workstation} from "./valley-desk.jsx";
import {Seated} from "./valley-cast.jsx";
import {Bench,Fixture,Plant,WindowView} from "./valley-props.jsx";
import {Walker} from "./office-team.jsx";
import {pub,partner} from "./pub.mjs";
import {number} from "./living-office.mjs";

export function CafeTable({left,right}){
  return <g stroke="#443038" strokeWidth="1.8" strokeLinejoin="round">
    <g transform="translate(55 10) scale(-.86 .86) translate(-133 0)"><Seated i={left}/></g>
    <g transform="translate(205 10) scale(.86 .86) translate(-133 0)"><Seated i={right}/></g>
    <g fill="#a15b38">
      <path d="M125 87H135V134L158 140V144H103V140L125 134Z"/>
      <rect x="80" y="82" width="100" height="15" rx="6"/>
      <ellipse cx="130" cy="82" rx="50" ry="10" fill="#e7ab68"/>
      {[108,151].map(x=><g key={x} transform={`translate(${x} 80)`}>
        <path d="M6-12q12 2 0 8" fill="none" stroke="#ffdc9d" strokeWidth="3"/>
        <path d="M-7-15H7L6 1H-6Z" fill="#ffedbd"/>
        <ellipse cy="-15" rx="7" ry="2" fill="#69383b" strokeWidth="1"/>
      </g>)}
    </g>
  </g>;
}

function Outing({i,place,night}){
  if(place==="Arcade")return <>
    <Fixture kind="arcade" x={8} y={4} w={92} h={141}/>
    <g transform="translate(128 148) scale(-.88 .88)"><Walker index={i}/></g>
  </>;
  return <>
    <WindowView night={night} x={3} y={3} w={170} h={77}/>
    <Bench x={29} y={150} w={120} couch={place==="Patio"}/>
    <Plant x={23} y={153} size={1.15}/>
    <g transform="translate(-29 12) scale(.93)"><Seated i={i} bench/></g>
  </>;
}

// Use the last actual sitting for this evening. Silent nights create no pair history.
function tables(guests,minute,world){
  const sitting=world.club.history.findLast(row=>row.at<=minute&&Math.floor(row.at/1440)===Math.floor(minute/1440));
  const pairs=[];
  for(const i of guests){
    const j=sitting?partner(i,sitting.at,world.seed):(i%2?i-1:i+1);
    if(i<j&&guests.includes(j))pairs.push([i,j]);
  }
  return pairs;
}
export function Venue({place,people,index,profiles,choose,minute,world,playing}){
  const guests=people.flatMap((p,i)=>p.to===place&&!p.moving?[i]:[]);
  const office=place==="Office",club=place===pub;
  if(!office&&!guests.length)return null;
  const seats=club?tables(guests,minute,world):(office?people.map((_,i)=>i):guests).map(i=>[i]);
  return <section className={"sv-venue"+(club?" sv-club":"")} data-still={!playing} aria-label={place+" scene"}>
    <header><strong>{place}</strong><span>{guests.length} here · Fictional scene</span></header>
    <div className="sv-seats">
      {seats.map(([i,j])=><div key={i} className="sv-slot">
        <svg viewBox={club?"0 0 260 156":"0 0 176 156"} aria-hidden="true">
          {office?<Workstation i={i} backdrop occupied={guests.includes(i)}/>:
            club?<CafeTable left={i} right={j}/>:<Outing {...{i,place}} night={minute%1440>=1080}/>}
        </svg>
        {(club?[i,j]:[i]).map(k=>guests.includes(k)?
          <button key={k} onClick={()=>choose(k)} aria-pressed={index===k} aria-label={"Follow "+profiles[k].name+", desk "+number(k)}
            title={profiles[k].name}>{number(k)} · {profiles[k].name}</button>:
          <span key={k}>{number(k)} · Away</span>)}
      </div>)}
    </div>
  </section>;
}
