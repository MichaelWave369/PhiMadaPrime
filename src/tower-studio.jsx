import React,{memo,useId,useState} from "react";
import {Bay} from "./valley-drive.jsx";
import {BayLight} from "./valley-marquee.jsx";
import {Workstation} from "./valley-desk.jsx";
import {Plant} from "./valley-props.jsx";
import {Clock,Meter} from "./valley-screens.jsx";
import {WindowCat} from "./valley-animals.jsx";
import {StreamBus,Plans,PatchBay,Receiver} from "./tower-instruments.jsx";

const icons={
  Directory:"M2 5h7l2 3h11v12H2Z M2 10h20",
  Signals:"M2 12h4l3-8 5 16 3-8h5",
  Coverage:"M3 20V12h4v8zm7 0V4h4v16zm7 0V8h4v12z",
  Contracts:"M5 2h10l4 4v16H5zm3 6h5m-5 4h8m-8 4h6",
  Missions:"M5 22V3m0 1h14l-3 5 3 5H5",
  RepoNerve:"M6 9v7M7 14c2-5 10-1 10-7M3 6a3 3 0 1 0 6 0a3 3 0 1 0-6 0M3 19a3 3 0 1 0 6 0a3 3 0 1 0-6 0M14 5a3 3 0 1 0 6 0a3 3 0 1 0-6 0",
  "Φ World":"M2 12a10 10 0 1 0 20 0a10 10 0 1 0-20 0m1 0h18M12 2Q3 12 12 22Q21 12 12 2",
  ThinkTank:"M9 17c0-5-4-4-4-9a7 7 0 0 1 14 0c0 5-4 4-4 9zm1 4h4m-2-5v-5",
  "Xi-Room":"M4 5Q3 20 19 19ZM11 12l7-7M9 17l-3 5m-3 0h9M16 1q6 1 7 7",
  PhiStream:"M2 7l10-5 10 5-10 5zm0 5 10 5 10-5M2 17l10 5 10-5"
};
export function TowerIcon({tab}){
  return <svg viewBox="0 0 24 24" width="17" height="17" aria-hidden="true" focusable="false">
    <path d={icons[tab]} stroke="currentColor" strokeWidth="1.9" fill="none" strokeLinejoin="round" strokeLinecap="round"/>
  </svg>;
}
const settings={
  PhiStream:{title:"PHISTREAM",caption:"MEMORY LAB  /  SIMULATION",crew:[2,7],pose:"read",instrument:StreamBus},
  Missions:{title:"MISSIONS",caption:"PLANNING ROOM  /  REVIEW",crew:[8,0],pose:"read",instrument:Plans},
  RepoNerve:{title:"REPONERVE",caption:"FLEET ARCHIVE  /  ILLUSTRATION",crew:[5,11],pose:"type",instrument:PatchBay},
  "Xi-Room":{title:"XI-ROOM",caption:"RECEIVER  /  OFFLINE",crew:[3,4],pose:"coffee",instrument:Receiver}
};
const Windows=memo(function Windows({light,room}){
  const {crew,pose}=settings[room];
  return <>
    <rect width="1160" height="272" fill="var(--tower-wall)"/>
    <Bay x={7} y={5} width={344} height={144} light={light}/>
    <Bay x={855} y={5} width={304} height={144} light={light}/>
    <g stroke="#432536" strokeWidth="2">
      <path fill="#fff2b3" opacity=".18" stroke="none" d="M50 7H82L42 145H10ZM91 7H99L59 145H51ZM1014 7H1040L1000 145H974Z"/>
      <path fill="#8a5146" d="M0 0H1160V15H0ZM0 146H1160V162H0ZM142 14H150V147H142ZM1010 14H1018V147H1010Z"/>
      <path d="M5 11H1155M5 150H1155M146 15V145M1014 15V145" stroke="#f1bb79"/>
      <path d="M0 217H1160V272H0Z" fill="var(--tower-carpet)"/>
      <path d="M0 216H1160M0 263H1160" stroke="#cd8b65" strokeWidth="4"/>
      <path d="M10 240H1150" stroke="#ffc181" strokeDasharray="3 4" opacity=".3"/>
    </g>
    <Plant x={35} y={145} size={1.19}/><Plant x={1123} y={145} size={1.25}/>
    {[52,1108].map(x=><g key={x} transform={`translate(${x} 15)`}>
      <path d="M0 0v12" stroke="#362334" strokeWidth="4"/>
      <path d="M-19 23L-46 86H44L19 23Z" fill="#ffcd62" opacity=".15"/>
      <circle cy="22" r="8" fill="#fff1b6"/>
      <path d="M-20 23Q-17-4 0 9Q17-4 20 23Z" stroke="#4b2c35" fill="#377a78" strokeWidth="2"/>
      <path d="M-17 20H17" stroke="#fbd793" strokeWidth="3"/>
    </g>)}
    <g transform="translate(244 61) scale(-1.27 1.27)"><Workstation i={crew[0]}/></g>
    <g transform="translate(916 61) scale(1.27)"><Workstation i={crew[1]} action={pose}/></g>
    <WindowCat x={room==="Xi-Room"?47:1100} y={259} size={1.03}/>
  </>;
});

function Rack({room,frame}){
  const id=useId(),{title,caption,instrument:Instrument}=settings[room];
  return <>
    <defs>
      <linearGradient id={id} x2="0" y2="1">
        <stop stopColor="#efb679"/><stop offset=".16" stopColor="#a96443"/><stop offset="1" stopColor="#582d37"/>
      </linearGradient>
      <linearGradient id={id+"-plate"} x2="0" y2="1">
        <stop stopColor="#e99c5a"/><stop offset=".32" stopColor="#ffe1a2"/><stop offset=".65" stopColor="#fff2c4"/><stop offset="1" stopColor="#d6985c"/>
      </linearGradient>
      <radialGradient id={id+"-tube"}><stop stopColor="#284e50"/><stop offset="1" stopColor="#142532"/></radialGradient>
      <pattern id={id+"-dots"} width="13" height="13" patternUnits="userSpaceOnUse">
        <path d="M2 1h1" stroke="#82dad0" strokeWidth="1.7" opacity=".31"/>
      </pattern>
    </defs>
    <g stroke="#382432" strokeLinejoin="round" strokeWidth="3">
      <path d="M242 267V54L266 27H362L389 3H771L798 27H894L918 54V267Z" fill={`url(#${id})`}/>
      <path d="M251 260V57L269 36H370L391 11H769L790 36H891L909 57V260Z" fill="#442636" stroke="#fac88d" strokeWidth="2"/>
      <path d="M396 12H764L780 32V48L767 60H393L380 48V32Z" fill={`url(#${id}-plate)`} stroke="#bc7751" strokeWidth="2"/>
      <path d="M404 35H437M415 29H437M723 35H756M723 29H745" stroke="#996144" strokeWidth="2"/>
      <path d="M265 69H895V232H265Z" fill="#9f775a" stroke="#1b1c29"/>
      <rect x="273" y="71" width="614" height="158" rx="12" fill={`url(#${id}-tube)`} strokeWidth="4"/>
      <rect x="276" y="73" width="608" height="154" rx="9" fill={`url(#${id}-dots)`} stroke="#7aa098" strokeWidth="1.3"/>
      <g transform="translate(339 35) scale(.76)"><Clock/></g>
      <g transform="translate(821 35)">
        <circle r="24" fill="#265058" stroke="#fbc582"/><circle r="19" strokeWidth="1.3" fill="#153537" stroke="#d79b68"/>
        <text y="10" fill="#ffdc91" fontFamily="Georgia,serif" fontSize="30" stroke="none" textAnchor="middle">Φ</text>
      </g>
      {[283,314,846,877].map(x=><g key={x} transform={`translate(${x} 246)`}>
        <circle r="10" stroke="#ca9868" strokeWidth="2" fill="#745156"/>
        <path d="M-6-6L-1-1" stroke="#ffebad"/>
      </g>)}
      <g transform="translate(343 235) scale(2.05 .97)"><Meter color="#87ebcb"/></g>
      <g transform="translate(818 235) scale(-2.05 .97)"><Meter color="#ffc777"/></g>
    </g>
    <text x="580" y="47" fontWeight="bold" textAnchor="middle" fontFamily="Georgia,serif" fontSize="33" letterSpacing="3.5" fill="#552a38">{title}</text>
    <g transform="translate(277 73)"><Instrument frame={frame}/></g>
    <text x="580" y="251" fontWeight="bold" textAnchor="middle" fontFamily="monospace" fontSize="13" letterSpacing="2" fill="#ffde99">
      {frame?`L${String(frame.layer).padStart(2,"0")}  •  ${frame.action.toUpperCase()}`:caption}
    </text>
  </>;
}
export function TowerStudio({room,light,onLight,frame,paused,onPause}){
  const [hide,collapse]=useState(false),[stop,freeze]=useState(false);
  const still=paused??stop,change=onPause??freeze;
  return <section className="tc-scene" aria-label={room+" illustration"} data-light={light} data-still={still}>
    {!hide&&<svg className="tc-room" viewBox="0 0 1160 272" aria-hidden="true" focusable="false">
      <Windows {...{light,room}}/>
      <Rack {...{room,frame}}/>
      <rect x="3" y="3" width="1154" height="266" rx="8" stroke="#3e2032" strokeWidth="6" fill="none"/>
      <rect x="6" y="6" width="1148" height="260" rx="6" stroke="#daa16b" strokeWidth="2" fill="none"/>
    </svg>}
    <div className="tc-switches">
      <span>{settings[room].caption}</span>
      {!hide&&<><BayLight {...{light,onLight}}/>
        <button type="button" onClick={()=>change(!still)}>{still?"Resume animation":"Pause animation"}</button></>}
      <button type="button" aria-expanded={!hide} onClick={()=>collapse(!hide)}>{hide?"Show scene":"Hide scene"}</button>
    </div>
  </section>;
}
