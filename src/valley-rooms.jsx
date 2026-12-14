import React from "react";
import {Fixture,Plant,Roadster} from "./valley-props.jsx";
import {Walker} from "./office-team.jsx";
import {Bay} from "./valley-drive.jsx";

export function ServiceBay({room,i,light}){
  const outside=room==="parking",racks=room==="server";
  return <g strokeLinejoin="round">
    {outside?<Bay light={light}/>:<>
      <rect width="360" height="130" fill="#585569"/>
      <path d="M0 22H360M0 34H360M0 46H360M0 58H360M0 70H360M0 82H360M0 94H360M0 106H360M0 118H360" stroke="#353346" strokeWidth="2"/>
      <path d="M12 130V0H36V130M324 130V0H348V130" fill="#914d40" stroke="#332837" strokeWidth="2"/>
      <path d="M46 12H130M224 12H310" stroke="#efe9bb" strokeWidth="6"/>
      <path d="M43 17H134L165 116H12ZM222 17H314L343 116H194Z" fill="#fae3a3" opacity=".13"/>
    </>}
    <path d="M0 114H360V180H0Z" fill="#555363"/>
    <path d="M0 113H360" stroke="#3c343d" strokeWidth="4"/>
    {racks?<g>
      {[0,1,2,3].map(n=><g key={n} transform={`translate(${28+76*n} 18)`}>
        <Fixture kind="rack" x={0} y={0} w={79} h={117}/>
        <path className="sv-rack" d="M12 14h8m31 20h8M35 51h11m5 17h8" stroke="#a2ffe3" strokeWidth="2" strokeDasharray="2.5 2" style={{animationDelay:-n*.34+"s"}}/>
      </g>)}
      <ellipse cx="185" cy="163" rx="32" ry="6" fill="#241c2a" opacity=".48"/>
      <g transform="translate(185 162) scale(.93)"><Walker index={i}/></g>
    </g>:<>
      <path d="M0 122H360M65 121L24 180M295 121L336 180" stroke="#f6c96e" strokeWidth="3"/>
      <path d="M3 103H357V113H3Z" fill="#393242"/>
      <path d="M4 109H358" stroke="#ecaf50" strokeWidth="6" strokeDasharray="11 10"/>
      {outside?<><Plant x={40} y={137} size={1.6}/><Plant x={330} y={133} size={1.12}/></>:
        <g stroke="#322837" strokeWidth="2">
          <rect x="20" y="72" width="54" height="59" rx="3" fill="#b34d42"/>
          <path d="M19 75H75M24 90H70M24 102H70M24 114H70" stroke="#ffd495" strokeWidth="2.6"/>
          <path d="M285 128V64H325V128Z" fill="#457376"/>
          <path d="M293 71H317V94H293Z" fill="#ffd694"/>
          <path d="M325 77Q342 83 334 105T324 98" fill="none" strokeWidth="3"/>
        </g>}
      <Roadster x={180} y={105} i={i} scale={2.36}/>
    </>}
  </g>;
}

export function Terrace({light}){
  return <>
    <Bay light={light} height={134}/>
    <path d="M0 123H360V180H0Z" fill="#b36f4e"/>
    <path d="M0 123H360M0 139H360M0 158H360M0 179H360" stroke="#68403c" strokeWidth="2"/>
    <path d="M0 103H360" stroke="#68403c" strokeWidth="46" strokeDasharray="4 24"/>
    <path d="M0 80H360" stroke="#5b3539" strokeWidth="8"/>
    <path d="M0 77H360" stroke="#ffe5ab" strokeWidth="3"/>
    <Plant x={43} y={147} size={2}/><Plant x={303} y={142} size={1.47}/>
    <Plant x={334} y={164} size={1.08}/>
  </>;
}

export function TableForOne({lunch}){
  return <g stroke="#4b2b36" strokeWidth="1.8" strokeLinejoin="round">
    <ellipse cx="28" cy="146" rx="49" ry="6" fill="#402234" opacity=".27" stroke="none"/>
    <path d="M21 81H34V135L58 139V145H-6V139L21 135Z" fill="#875042"/>
    <rect x="-24" y="72" width="103" height="13" rx="6" fill="#8a4b36"/>
    <ellipse cx="27" cy="72" rx="51" ry="10" fill="#da8e55"/>
    {lunch?<g>
      <ellipse cx="30" cy="70" rx="25" ry="7" fill="#ffebc7"/>
      <path d="M13 68L23 54 48 59V68L35 72Z" fill="#eba057"/>
      <path d="M14 64L30 59 48 62 34 69Z" fill="#7c994d"/>
      <path d="M14 60L27 52 49 58 35 65Z" fill="#ffe890"/>
      <path d="M-8 50H5L3 70H-6Z" fill="#79bdb7"/>
    </g>:<>
      <path d="M-3 73L5 65 30 67 29 75Z M35 66L61 60 64 69 39 75Z" fill="#ffe5b0"/>
      <path d="M8 68l18 1m-21 1 16 2m19-5 15-3m-11 6 12-3" strokeWidth="1"/>
      <path d="M12 60L37 70" stroke="#286366" strokeWidth="3.1"/>
    </>}
  </g>;
}
