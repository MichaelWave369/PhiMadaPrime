import React from "react";
import {SheetPiece} from "./office-team.jsx";
import {sprites} from "./office-silhouettes.mjs";
import {Eyelids} from "./valley-cast.jsx";
import {DeskPortrait} from "./valley-desk.jsx";
import {faces} from "./thinktank-studio.jsx";

export function Badge({id}){
  const i=faces[id];
  const [x,y,w]=sprites[i][0].split(" ").map(Number);
  return <span className="tt-badge" aria-hidden="true">
    <svg viewBox={`${x-6} ${y-13} ${w+12} ${w+12}`}>
      <SheetPiece index={i}/><Eyelids i={i}/>
    </svg>
  </span>;
}

export function Portrait({person,ori=false}){
  return <div className="tt-portrait" aria-hidden="true">
    <DeskPortrait index={faces[person.id]} pose={ori?"Reading":"Working"}/>
    <span>{ori?"Ori Council":"Mission core"} · {person.name}</span>
  </div>;
}

// Little desktop automata. Each instrument is illustrative, like the role card.
const enamel=["#bb7761","#619b93","#876a94","#5a8aa9","#cc994a","#659479","#c36a7a"];
const tools=[
  "M-8-6H1L6-3 4-1H1V8H-2V-1H-8Z",
  "M-8 0L-2 6 8-6",
  "M-6-7V-2L0 3V8M6-7V-2L0 3",
  "M3 3L8 8M4-2A6 6 0 1 1-8-2A6 6 0 1 1 4-2",
  "M-6-8H3L7-4V8H-6ZM-3-2H3M-3 2H3",
  "M-7 1L0-6 7 1M0-5V8",
  "M-8 0Q-1-1 0-8Q2-1 8 0Q1 2 0 8Q-1 1-8 0Z"
];
export function Automaton({i}){
  const paint=enamel[i];
  return <svg className="tt-bot-art" aria-hidden="true" viewBox="0 0 146 114"
    style={{"--lag":(-.87*i-.3)+"s"}} stroke="#392535" strokeWidth="2" strokeLinejoin="round">
    <ellipse cx="73" cy="105" rx="51" ry="6" fill="#20182a" opacity=".55" stroke="none"/>
    <g transform="translate(73 62)">
      {[-1,1].map(side=><g key={side} transform={`scale(${side} 1)`}>
        <path d="M5 22V39H23V33H15V22" fill="#dcc393"/>
        <rect x="3" y="34" width="25" height="9" fill={paint} rx="4"/>
        <g transform="translate(22 4)">
          <g className={side===(i%2?-1:1)?"tt-wave":undefined}>
            <path d="M-5 3L5 15 21 4" fill="none" strokeWidth="10"/>
            <path d="M-5 3L5 15 21 4" fill="none" strokeWidth="6" stroke="#efcc97"/>
            <circle cx="5" cy="15" r="5.5" fill={paint}/>
            <path d="M21 3L15-4 19-11 22-4 30-6 29-1Z" fill="#e3af74"/>
          </g>
        </g>
        <circle cx="21" cy="3" r="7" fill={paint}/>
      </g>)}
      <path d="M-20-7H20L18 27H-18Z" fill={paint}/>
      <rect x="-15" y="-1" width="30" height="23" rx="5" fill="#1b3541"/>
      <path transform="translate(0 11)" d={tools[i]} stroke="#9effd9" strokeWidth="2.6" fill="none"/>
      <g className="tt-robot-head">
        <path d="M-2-40L-12-53" stroke="#edcb8f" strokeWidth="3"/>
        <circle cx="-12" cy="-53" r="4" fill="#ffc975"/>
        <rect x="-36" y="-32" width="72" height="18" rx="5" fill={paint}/>
        <rect x="-29" y="-44" width="58" height="41" rx={i%2?15:6} fill="#f5d5a1"/>
        <rect x="-24" y="-39" width="48" height="30" rx={i%2?10:4} fill="#22323a"/>
        <g className="tt-lenses" stroke="#98f9cf" fill="#98f9cf">
          {i===3?<circle cy="-24" r="8" fill="#549797" strokeWidth="3"/>:
            [-10,10].map(x=><rect key={x} x={x-3} y="-31" width="6" height={i%3?10:7} rx={i%2?3:1}/>)}
        </g>
        <path d="M-4-16Q0-13 4-16" stroke="#ffdda3" fill="none"/>
      </g>
    </g>
  </svg>;
}
