import React from "react";
import {Walker} from "./office-team.jsx";
import {Seated} from "./valley-cast.jsx";
import {Workstation} from "./valley-desk.jsx";
import {Bench,Books,Fixture,Plant,Roadster,WindowView} from "./valley-props.jsx";
import {CafeTable} from "./valley-venues.jsx";

function Pendants(){
  return [136,477].map(x=><g key={x} transform={`translate(${x} 18)`}>
    <path d="M0 0V53" stroke="#3f2c37" strokeWidth="4"/>
    <path d="M-34 64L-13 40H13L34 64Z" fill="#598678" stroke="#412f36" strokeWidth="3"/>
    <ellipse cy="64" rx="34" ry="6" fill="#ffe7a8" stroke="#674035" strokeWidth="2"/>
    <path d="M-32 66H32L123 320H-123Z" fill="url(#sv-light)"/>
  </g>);
}

function Set({place,night}){
  const office=place==="Office",outside=place==="Park"||place==="Patio";
  return <>
    <defs>
      <pattern id="sv-trim" width="128" height="23" patternUnits="userSpaceOnUse">
        <rect width="128" height="23" fill={night?"#80463b":"#b87e56"}/>
        <path d="M0 0H128" stroke="#512c34" strokeWidth="2"/>
        <path d="M0 3H128M22 12H54M80 8H110" stroke="#fed18b" opacity=".27"/>
      </pattern>
      <linearGradient id="sv-light" x2="0" y2="1">
        <stop stopColor="#ffdb88" stopOpacity=".34"/><stop offset="1" stopColor="#ffc15d" stopOpacity="0"/>
      </linearGradient>
    </defs>
    <rect width="640" height="360" fill="url(#sv-trim)"/>
    <rect width="640" height="241" fill={night?"#3b2432":office?"#dfc9a4":"#cc9a70"}/>
    <path d="M0 236H640M0 42H640" stroke="#5e3942" strokeWidth="14"/>
    <path d="M0 229H640M0 49H640" stroke="#ecbe73" strokeWidth="3"/>
    {outside?<WindowView x={-10} y={30} w={660} h={215} night={night}/>:<>
      {!office&&<WindowView sky={false} x={33} y={67} w={268} h={125} night={night}/>}
      <WindowView x={367} y={67} w={222} h={104} night={night}/>
      {office?<>
        <rect x="62" y="68" width="205" height="112" fill="#b77c59" stroke="#54323a" strokeWidth="6"/>
        {[0,1,2,3].map(n=><g key={n} transform={`translate(${81+n*46} ${84+n%2*13}) rotate(${n%2?7:-5})`}>
          <rect width="34" height="42" fill={n===1?"#a9d4bc":"#ffe1a6"}/>
          <circle cx="16" cy="4" r="3" fill="#ad4e48"/>
          <path d="M4 13h24M4 21h24M4 29h13" stroke="#a48160" strokeWidth="2"/>
        </g>)}
        <Books x={318} y={107}/>
      </>:<>
        <Books x={318} y={109}/><Books x={318} y={162}/>
        <Pendants/>
      </>}
    </>}
    <Plant x={39} y={284} size={2.2}/>
    <Plant x={610} y={248} size={1.5}/>
  </>;
}

// Caption and station have separate halves of the frame, including in fullscreen.
export function CinemaStage({scene,night,moving}){
  const {who,guest,place}=scene;
  return <svg className="sv-film" viewBox="0 0 640 360" aria-hidden="true">
    <Set {...{place,night}}/>
    <g className="sv-camera">
      {moving?<Roadster x={471} y={232} scale={3} i={who}/>:
        place==="Office"?<g transform="translate(328 58) scale(1.68)"><Workstation i={who}/></g>:
        guest!=null?<g transform="translate(327 113) scale(1.16)"><CafeTable left={guest} right={who}/></g>:
        place==="Arcade"?<>
          <Fixture kind="arcade" x={329} y={81} w={152} h={220}/>
          <g transform="translate(535 319) scale(-1.64 1.64)"><Walker index={who}/></g>
        </>:scene.card?<g transform="translate(481 323) scale(1.7)"><Walker index={who}/></g>:<>
          <Bench x={344} y={304} w={235} couch={place==="Home"}/>
          <g transform="translate(292 77) scale(1.58)"><Seated i={who} bench/></g>
        </>}
    </g>
  </svg>;
}
