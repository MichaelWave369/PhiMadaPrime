import React from "react";
import {Face,accent} from "./valley-cast.jsx";
import {number} from "./living-office.mjs";
import floor from "./assets/office/floor.jpg";

// Reuse the original office fixtures without changing the room JPEG.
const fixtures={
  coffee:"28 425 279 150",rack:"358 425 100 134",arcade:"936 425 108 154"
};
export function Fixture({kind,x,y,w,h}){
  return <svg x={x} y={y} width={w} height={h} viewBox={fixtures[kind]} preserveAspectRatio="none" overflow="hidden">
    <image href={floor} width="1152" height="864"/>
  </svg>;
}

export function Plant({x,y,size=1}){
  return <g transform={`translate(${x} ${y}) scale(${size})`} stroke="#4b3536" strokeWidth="1.45" strokeLinejoin="round">
    <ellipse rx="16" ry="4" fill="#3e272e" stroke="none" opacity=".28"/>
    <path d="M-11-17L-8 0Q0 3 8 0L11-17Z" fill="#b06a47"/>
    <path d="M-8-12L-6-3M-2-12V-2" stroke="#e9af6e"/>
    <rect x="-13" y="-18" width="26" height="6" rx="2" fill="#d49053"/>
    <path d="M0-16V-46M0-22L-11-34M0-23L12-35" fill="none" strokeWidth="2.2"/>
    <path d="M-4-20Q-21-15-18-30Q-6-34-4-20M5-22Q4-39 19-34Q20-21 5-22M0-29Q-17-30-13-45Q-1-47 0-29" fill="#4f8266"/>
    <path d="M1-33Q-5-52 9-54Q18-40 1-33M-2-27Q-2-39 12-40Q15-29-2-27" fill="#81a86a"/>
    <path d="M-16-27l7 4M3-39l5-10M5-27l6-6" stroke="#c7d985" fill="none" strokeWidth="1.3"/>
  </g>;
}

export function WindowView({x=0,y=0,w=100,h=80,night=false,sky=true}){
  return <g transform={`translate(${x} ${y}) scale(${w/200} ${h/90})`} stroke="#4b3336" strokeWidth="2">
    <rect width="200" height="90" fill="#90654e"/>
    <path d="M5 6H195V83H5Z" fill={night?"#433452":"#94c4ca"}/>
    {sky&&<circle cx="151" cy="30" r="15" fill={night?"#ffe3a3":"#ffebbe"} stroke="none"/>}
    <path d="M6 53L36 29 59 46 110 24 159 49 194 34V79H6Z" fill={night?"#282542":"#649495"} stroke="none"/>
    <path d="M6 63Q33 49 90 60T194 51V82H6Z" fill={night?"#433552":"#799863"} stroke="none"/>
    <path d="M6 70L30 66V50H53V61H65V42H88V70L114 67V53H142V62H164V51H181V70H194V82H6Z" fill={night?"#241f35":"#54777b"} stroke="none"/>
    <path d="M33 54h18M69 49h17M69 55h17M119 58h19M168 56h12" stroke={night?"#ffca78":"#e3dba2"} strokeWidth="4" strokeDasharray="4 4"/>
    <path d="M49 6L6 51V65L63 6M83 6L10 82H18L91 6" fill="#fff" stroke="none" opacity=".18"/>
    <path d="M95 3H103V86H95ZM3 2H197V14H3Z" fill="#b38157"/>
    <path d="M0 85H200V91H0Z" fill="#ecc38a"/>
  </g>;
}

export function Books({x,y}){
  return <g transform={`translate(${x} ${y})`} stroke="#51393a" strokeWidth="1.4">
    {["#7f9b89","#b05c53","#7a6784","#edbc7a","#54808b","#b5674e"].map((color,i)=>
      <g key={i} transform={`translate(${i*7} 0) rotate(${i===5?13:0})`}>
        <rect y={-26+i%3*3} width="7" height={26-i%3*3} rx="1" fill={color}/>
        <path d="M1-6h5M1-16h5" stroke="#f7d49c"/>
      </g>)}
    <path d="M-4 0h56v4H-4Z" fill="#c08959"/>
  </g>;
}

export function Bench({x,y,w,couch=false}){
  return <g transform={`translate(${x} ${y})`} stroke="#4b3536" strokeWidth="1.8" strokeLinejoin="round">
    <rect x="4" y="-13" width={w-8} height="13" fill="#6e4736"/>
    <rect x="1" y="-53" width={w-2} height="40" rx={couch?9:2} fill={couch?"#427577":"#ae6947"}/>
    {couch?<path d={`M7-24V-44H${w-8}V-24ZM${w/2}-44V-24`} fill="#659696" stroke="#36535a"/>:
      <path d={`M2-44h${w-4}M2-35h${w-4}M2-26h${w-4}`} stroke="#ffc17d" strokeWidth="3"/>}
    <rect y="-24" width={w} height="17" rx="4" fill={couch?"#599194":"#b67247"}/>
    <path d={`M1-23H${w-1}V-15H1Z`} fill={couch?"#8eb5a4":"#dda060"}/>
  </g>;
}

export function Plate({x,y,i,selected}){
  return <g transform={`translate(${x} ${y})`}>
    <rect x="-13" y="-8" width="26" height="16" rx="4" fill={selected?"#ffe392":"#362431"} stroke={selected?"#493038":"#cb9b6d"} strokeWidth="1.3"/>
    <text y="4.5" textAnchor="middle" fill={selected?"#37222e":"#fff3cd"} fontFamily="monospace" fontWeight="bold" fontSize="13">{number(i)}</text>
  </g>;
}

// Local origin at center. Plate numbers always stay upright.
export function Roadster({x,y,i,selected,scale=1}){
  return <g data-car={i+1} transform={`translate(${x} ${y}) scale(${scale})`}>
    <ellipse cy="19" rx="40" ry="6" fill="#211528" opacity=".4"/>
    <g stroke="#342434" strokeWidth="2" strokeLinejoin="round" fill={accent(i)}>
      <path d="M-33 4L-26-22Q-24-27-19-27H22Q30-26 31-19L36 6Z"/>
      <path d="M-26-3L-20-21H24L29-3Z" fill="#49636e"/>
      <path d="M-21-4L-8-20H3L-11-4" fill="#e0f1e2" opacity=".4" stroke="none"/>
      <g transform="translate(12 -5) scale(.42)"><Face i={i}/></g>
      <path d="M-32-1V-6H-40V-2Z M34-1V-6h7v4Z"/>
      <path d="M-32 11H-21V23H-32ZM21 11H32V23H21Z" fill="#2e2230"/>
      <rect x="-36" y="-5" width="72" height="23" rx="6"/>
      <path d="M-35 12h70v6h-70Z" fill="#ab9288"/>
      <path d="M-31 2H-18V9H-31ZM18 2H31V9H18Z" fill="#ffdf8a"/>
    </g>
    <Plate {...{i,selected}} x={0} y={9}/>
  </g>;
}
