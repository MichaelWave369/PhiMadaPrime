import React from "react";
import {Seated,rhythm,accent} from "./valley-cast.jsx";

// One 176 × 156 bay. The left side is the project, the right is the worker.
function Terminal({i,on}){
  return <g stroke="#4b3836" strokeWidth="1.6" strokeLinejoin="round">
    <path d="M21 65H67L71 74H18Z" fill="#a99783"/>
    <path d="M13 20L37 14 72 17 74 66 33 69 12 59Z" fill="#c2b097"/>
    <path d="M14 21L39 15 70 18 33 25Z" fill="#f6e5c4" stroke="none"/>
    <path d="M16 28l12 3M16 31l12 3M16 34l12 3M16 37l12 3" strokeWidth="1.2" opacity=".7"/>
    <path d="M32 24Q32 19 37 19L72 17Q76 17 76 21V64Q76 68 72 68L36 70Q32 70 32 66Z" fill="#eddbb8"/>
    <path d="M36 24L72 22V57L36 59Z" fill="#988375" strokeWidth="1"/>
    <g transform="translate(39 26) skewY(-3)" stroke="none">
      <rect width="32" height="31" rx="3" fill="#172931"/>
      {on&&<>
        <rect x="1" y="1" width="30" height="29" rx="3" fill="#234246"/>
        <path d="M4 5h15m2 0h5M4 9h7m2 0h10M4 13h17M4 17h6m2 0h5" stroke="#90e2b4" strokeWidth="1.6"/>
        <path d="M4 21h19" className="sv-line" stroke="#92e8c8" strokeWidth="1.6"/>
        <rect x="4" y="24" width="4" height="3" fill="#a7f8b4" className="sv-cursor"/>
      </>}
      <path d="M1 18V4Q1 1 4 1H25Z" fill="#ffffed" opacity=".09"/>
    </g>
    <path d="M38 64h10m13-1h4" strokeWidth="2.5" stroke="#927966"/>
    <circle cx="70" cy="63" r="1.8" fill={on?"#a4f3a7":"#77605a"} strokeWidth=".8"/>
    <g transform={`translate(${i%2?17:55} ${i%2?44:11}) rotate(${i%2?6:-5})`} strokeWidth=".65">
      <path d="M0 0h13v12H0Z" fill={["#ffe293","#f3ab99","#a7d6c4"][i%3]}/>
      <path d="M2 4h9M2 7h6"/>
    </g>
  </g>;
}
function Furniture({i,on}){
  return <g stroke="#4b3836" strokeWidth="1.6" strokeLinejoin="round">
    <path d="M14 81h82v50H14Z" fill="#897362"/>
    <path d="M8 83h53v58H8Z" fill="#bba389"/>
    <path d="M13 90h43v17H13ZM13 110h43v27H13Z" fill="#dec6a4"/>
    <path d="M16 92h38M16 112h38" stroke="#fde8be"/>
    <path d="M26 97h16m-16 20h16" strokeWidth="4" stroke="#876e5c"/>
    <path d="M26 96h16m-16 20h16" strokeWidth="2" stroke="#eddbb8"/>
    <path d="M4 74L19 64H96L109 81V89H4Z" fill="#ccb083"/>
    <path d="M4 81L12 67H97L109 81Z" fill="#f5ddae"/>
    <path d="M6 83h101" stroke="#fff0cc"/>
    <Terminal {...{i,on}}/>
    <path d="M53 81L63 72H98L105 82H53Z" fill="#f3ead5"/>
    <path d="M64 75h34m-37 3h39" strokeDasharray="3 1.4" strokeWidth="1.8" stroke="#897469"/>
    <path d="M69 80h19" strokeWidth="1.3" stroke="#897469"/>
    {i%3===1?<g fill="#f6e6bc" strokeWidth="1">
      <path d="M9 76l17-6 14 1-3 8-18 1Z"/>
      <path d="M9 73l17-5 14 1-3 8-18 1Z"/>
      <path d="M19 72l12-2m-9 4l13-2m-11 4 8-1" opacity=".6"/>
    </g>:<g strokeWidth="1.3">
      <path d="M14 63Q4 59 7 68Q8 72 15 70" stroke="#643f32" strokeWidth="3" fill="none"/>
      <path d="M12 59H27V73Q21 78 13 74Z" fill={i%3?"#f1dbac":accent(i)}/>
      <ellipse cx="19.5" cy="59" rx="7.5" ry="2.3" fill="#513635" stroke="#fff0cf"/>
      <path d="M15 63v9" stroke="#fff0cf"/>
    </g>}
  </g>;
}
export function Workstation({i,occupied=true,backdrop=false}){
  return <g className="sv-workstation" data-desk={i+1} style={rhythm(i)}>
    {backdrop&&<>
      <rect width="176" height="156" fill="#817466"/>
      <path d="M0 0H176V106H0Z" fill="#d6c4a6"/>
      <path d="M0 0H176M2 1V105M174 1V105" fill="none" stroke="#f6e6c9" strokeWidth="3"/>
      <path d="M0 1H176V116H0ZM0 106H176" stroke="#634d47" strokeWidth="2" fill="none"/>
      <path d="M0 108H176V115H0Z" fill="#ae7b58"/>
    </>}
    <ellipse cx="82" cy="140" rx="78" ry="7" fill="#2c1c31" opacity=".19"/>
    <Furniture i={i} on={occupied}/>
    {occupied?<Seated i={i} typing/>:<VacantChair i={i}/>}
  </g>;
}
function VacantChair({i}){
  return <g transform="translate(-3 0)" stroke="#3f2931" strokeWidth="2">
    <path d="M132 91V136M107 145L132 136 155 145M132 136V148" fill="none" strokeWidth="6"/>
    <rect x="106" y="93" width="52" height="17" rx="7" fill={accent(i)}/>
    <rect x="110" y="60" width="44" height="38" rx="10" fill={accent(i)}/>
    <path d="M116 69q0-4 6-4h18" stroke="#fff" opacity=".4" fill="none"/>
  </g>;
}
export function DeskPortrait({index}){
  return <svg className="sv-bay" viewBox="0 0 176 156" preserveAspectRatio="none" aria-hidden="true" focusable="false">
    <Workstation i={index} backdrop/>
  </svg>;
}
