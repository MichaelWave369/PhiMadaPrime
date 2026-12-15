import React,{memo,useId,useRef,useState} from "react";
import {Bay} from "./valley-drive.jsx";
import {WindowCat} from "./valley-animals.jsx";
import {Books,Plant} from "./valley-props.jsx";
import {Seated} from "./valley-cast.jsx";
import {Workstation} from "./valley-desk.jsx";
import {Clock,Meter} from "./valley-screens.jsx";
import {Projector,Tube} from "./thinktank-projector.jsx";

// Illustrations for the four design roles and five council perspectives.
// These are cast indices, never personnel assignments or model bindings.
export const faces={
  vessie:3,gaia:5,brainc:0,pocketbrain:2,
  "ori-prime":1,"scout-ori":8,"forge-ori":11,"guardian-ori":7,"pocket-ori":4
};
const rooms={
  ...(!import.meta.env.VITE_PUBLIC_PAGES?{
  "office-Mikey":[0,6,"coffee"],"office-Relay":[6,0,"read"],
  "office-Ori":[1,0,"read"],"office-Astra":[11,0,"type"]}:{}),
  native:[0,10,"read"],overview:[0,6,"coffee"],ori:[1,9,"read"],
  "round-table":[1,2,"read"],project:[8,6,"type"],foundry:[2,7,"type"],
  registry:[4,1,"read"],monday:[10,3,"coffee"],mpfb:[11,4,"read"],
  "ori-memory":[1,7,"type"],"cognitive-foundry":[9,5,"read"],episteme:[7,0,"read"],
  router:[2,4,"read"],pipeline:[7,9,"type"],bots:[11,2,"type"],repos:[8,0,"coffee"],
  builds:[4,2,"type"],oversight:[9,8,"read"],pocket:[2,4,"coffee"],trust:[3,7,"read"],
  provenance:[5,11,"read"],tribrain:[10,0,"type"],inference:[6,9,"type"]
};
function BackWall({light,wood}){
  return <>
    <rect width="1120" height="232" fill="var(--tt-wall)"/>
    <Bay light={light} x={5} y={5} width={391} height={122}/>
    <Bay light={light} x={730} y={5} width={379} height={122}/>
    <g stroke="#442538" strokeWidth="2">
      <path d="M11 11H63L27 122H11ZM76 11H87L51 122H39ZM878 11H928L883 123H835ZM939 11H949L906 123H897Z" fill="#fff7cc" opacity=".16" stroke="none"/>
      {[10,156,958,1103].map(x=><g key={x}>
        <rect x={x} y="1" width="8" height="130" fill="#67393b"/>
        <path d={`M${x+5} 7v116`} stroke="#ebaf76" strokeWidth="1.4"/>
      </g>)}
      <path d="M3 2H1117V14H3ZM3 119H1117V133H3Z" fill={wood}/>
      <path d="M4 6H1114M7 122H1112" stroke="#ffce85"/>
      {Array.from({length:28},(_,i)=><path key={i} d={`M${i*40} 134v55`} opacity=".64"/>)}
      <path d="M0 180H1120V232H0Z" fill="var(--tt-carpet)"/>
      <path d="M0 182h1120M0 189h1120" stroke="#f4b479" opacity=".45"/>
      <path d="M0 219H1120" stroke="#e7ab7b" opacity=".3" strokeDasharray="2 5"/>
    </g>
    {[234,886].map(x=><g key={x} transform={`translate(${x} 0)`} stroke="#402433" strokeWidth="2">
      <path d="M0 0V22" strokeWidth="4"/>
      <path d="M-24 30L-63 113H63L24 30Z" fill="#ffda75" opacity=".12" stroke="none"/>
      <circle cy="34" r="15" fill="#ffe7a4" opacity=".28" stroke="none"/>
      <circle cy="33" r="8" fill="#fff5c9"/>
      <path d="M-6 19V14H6V19Q22 21 25 34H-25Q-22 22-6 19Z" fill="#327476"/>
      <path d="M-19 27H19M-22 32H22" stroke="#edb971"/>
    </g>)}
    <g transform="translate(10 124)">
      <Books x={4} y={-2}/><Books x={5} y={36}/>
      <path d="M0 35H55V84H0Z" stroke="#432735" strokeWidth="2" fill={wood}/>
      <path d="M7 42H48V57H7ZM7 63H48V78H7Z" fill="#76403d" stroke="#d89461"/>
      <path d="M22 49H33M22 70H33" stroke="#ffe0a1" strokeWidth="4"/>
    </g>
    <Plant x={37} y={96} size={1.36}/>
    <Plant x={1079} y={120} size={1.65}/>

  </>;
}
function Tape(){
  return <g transform="translate(311 69)" stroke="#382633" strokeWidth="1.8">
    <rect x="-7" y="-6" width="76" height="126" rx="5" fill="#71605e"/>
    <rect x="-4" y="-3" width="70" height="120" rx="4" fill="#e2b884"/>
    <path d="M0 0H62V57H0Z" fill="#3d3643"/>
    <path d="M5 16V36L13 46H50L57 36V16" fill="none" stroke="#c26e4f"/>
    {[15,47].map(x=><g key={x} transform={`translate(${x} 18)`}>
      <circle r="14.5" fill="#241e2a" stroke="#f6d397"/>
      <g className="tt-spool">
        <circle r="12" fill="#b99174"/>
        {[0,120,240].map(a=><path key={a} transform={`rotate(${a})`} d="M-2-5L-5-9Q0-11 5-9L2-5Z" fill="#382338"/>)}
        <circle r="3.5" fill="#e2e1bb"/>
      </g>
    </g>)}
    <rect x="21" y="41" width="20" height="9" rx="2" fill="#a67559"/>
    <path d="M3 65h54" stroke="#553940" strokeDasharray="6 3" strokeWidth="8"/>
    <path d="M4 63h52" stroke="#ffeda1" strokeDasharray="5 4" strokeWidth="2"/>
    <rect x="1" y="75" width="60" height="35" rx="3" fill="#ffe7a1"/>
    <path d="M8 96Q31 73 54 96" fill="none" stroke="#7d4c45" strokeWidth="5" strokeDasharray="2 3"/>
    <g transform="translate(31 107)"><path className="tt-needle" d="M0 0L-11-19" stroke="#b33642" strokeWidth="2.5"/></g>
    <path d="M23 108H39" strokeWidth="4"/>
  </g>;
}
function Stack(){
  return <g transform="translate(747 65)" stroke="#332436" strokeWidth="1.8">
    <rect x="-7" y="-3" width="76" height="125" rx="5" fill="#867677"/>
    {[0,1,2,3].map(i=><g transform={`translate(0 ${i*23})`} key={i}>
      <rect x="-4" y="0" width="70" height="23" rx="2" fill="#594855"/>
      <path d="M0 3h62" stroke="#af9077"/>
      <path d="M1 8h22M1 12h22M1 16h22" stroke="#302635"/>
      {[0,1,2,3].map(k=><rect key={k} x={29+k*8.5} y="9" width="5" height="6" rx="1" strokeWidth="1"
        className="tt-diode" style={{animationDelay:-(k*1.19+i*.43)+"s"}} fill={k%3?"#91fac9":"#ffd385"}/>)}
    </g>)}
    <rect x="-3" y="92" width="68" height="26" fill="#26373f"/>
    <g transform="translate(2 94) scale(1.96 1)"><Meter color="#ffda80"/></g>
  </g>;
}
function Cabinet({wood,cream,title}){
  return <g stroke="#3c2631" strokeWidth="2" strokeLinejoin="round">
    <path d="M286 229V36L311 11H368L382 1H738L752 11H809L834 36V229Z" fill={wood} strokeWidth="4"/>
    <path d="M294 221V39L314 19H373L385 8H735L747 19H806L826 39V221Z" fill="#412636" stroke="#ffd18c"/>
    <path d="M385 11H735L748 24V44L736 55H384L372 44V24Z" fill={cream} stroke="#b46a47" strokeWidth="2.8"/>
    <path d="M388 16H732L742 26V42L733 50H387L378 42V26Z" fill="none" stroke="#ae704b" strokeWidth="1.2"/>
    <path d="M393 34H430M690 34H727M402 29H427M693 29H718" stroke="#95593d"/>
    <path d="M389 62H731V190H389Z" fill="#ba8a60"/>
    <rect x="396" y="65" width="328" height="122" rx="12" fill="#221d29"/>
    <rect x="405" y="68" width="310" height="116" rx="11" fill="#1e3d40" stroke="#857561"/>
    <Tape/><Stack/>
    <g transform="translate(342 37) scale(.67)"><Clock/></g>
    <g transform="translate(778 37)">
      <circle r="21" fill="#1d3a3e" stroke="#f1bd84"/>
      <circle r="17.7" fill="#254f51" stroke="#c48763" strokeWidth="1.3"/>
      <text y="9" fill="#ffde99" fontFamily="Georgia,serif" fontSize="28" stroke="none" textAnchor="middle">Φ</text>
    </g>
    <g textAnchor="middle" fontWeight="bold" stroke="none">
      <text x="560" y="44" fontFamily="Georgia,serif" fontSize="31" letterSpacing="4" fill="#542d36">THINKTANK</text>
      <path d="M407 195H713L723 205L713 216H407L397 205Z" fill="#2a202d" stroke="#dc9f63" strokeWidth="1.5"/>
      <text x="560" y="210" fontFamily="monospace" fontSize="13.5" letterSpacing="1.6" fill="#ffe6a1">{title.toUpperCase()}</text>
    </g>
    {[313,369,749,805].map(x=><g key={x} transform={`translate(${x} 205)`}>
      <circle r="10" fill="#855047" stroke="#e8b479"/>
      <path d="M-1-3L-5-8" stroke="#fff2c4"/>
    </g>)}
  </g>;
}

function Meeting({i,mirror}){
  return <g transform={mirror?"translate(1120 0) scale(-1 1)":undefined}>
    <g transform="translate(251 40) scale(-1.16 1.16)"><Seated i={i} action={mirror?"read":"coffee"}/></g>
    <g transform="translate(81 44) scale(1.08)"><Seated i={mirror?10:6} action={mirror?"coffee":"read"}/></g>
    <g stroke="#4a2936" strokeWidth="2">
      <path d="M152 150h15v54l30 7v7h-75v-7l30-7Z" fill="#74514c"/>
      <path d="M106 144H213V155C209 175 110 174 106 155Z" fill="#8a5041"/>
      <ellipse cx="159.5" cy="144" rx="54" ry="14" fill="#d38655"/>
      <ellipse cx="159.5" cy="143" rx="49" ry="10" fill="#f9c376" strokeWidth="1"/>
      <path d="M142 140l30-1 11 7-30 4Z" fill="#ffe9ba" strokeWidth="1.2"/>
      <path d="M152 142l14-1m-10 4 16-2" strokeWidth="1"/>
    </g>
  </g>;
}

const Panorama=memo(function Panorama({light,page,title,who}){
  const id=useId(),wood=`url(#${id})`,cream=`url(#${id}-sign)`;
  const [lead,partner,pose]=rooms[page]??rooms.native;
  const cast=faces[who?.id]??lead;
  const meetings=page==="round-table";
  return <svg className="tt-panorama" aria-hidden="true" viewBox="0 0 1120 232" data-room={page}>
    <defs>
      <linearGradient id={id} x2="0" y2="1">
        <stop stopColor="#e8a464"/><stop offset=".22" stopColor="#a66043"/>
        <stop offset=".74" stopColor="#804038"/><stop offset="1" stopColor="#562937"/>
      </linearGradient>
      <linearGradient id={id+"-sign"} x2="0" y2="1">
        <stop stopColor="#cd874a"/><stop offset=".3" stopColor="#ffdd93"/>
        <stop offset=".63" stopColor="#fff0b9"/><stop offset="1" stopColor="#e7aa65"/>
      </linearGradient>
    </defs>
    <BackWall {...{light,wood}}/>
    <Cabinet {...{wood,cream}} title={who?who.name+"  ·  "+(page==="overview"?"Operators":title):title}/>
    {meetings?<><Meeting i={lead}/><Meeting i={partner} mirror/></>:<>
      <g transform="translate(285 24) scale(-1.31 1.31)"><Workstation i={cast}/></g>
      <g transform="translate(835 24) scale(1.31)"><Workstation i={partner} action={pose}/></g>
    </>}
    <WindowCat x={1061} y={216} size={1.06}/>
    <rect x="3" y="3" width="1114" height="226" rx="6" stroke="#4b2934" strokeWidth="6" fill="none"/>
    <rect x="5" y="5" width="1110" height="222" rx="5" stroke="#efb979" strokeWidth="1.6" fill="none"/>
  </svg>;
});

export function ThinkStudio({scene,page,title,who,light,paused,setPaused}){
  const [film,setFilm]=useState(0),[open,setOpen]=useState(false);
  const time=useRef(0);
  if(!scene)return null;
  return <>
    <div className="tt-studio" data-light={light} data-still={paused||open}>
      <Panorama {...{page,title,who,light}}/>
      <button type="button" className="tt-project" aria-label="Open ThinkTank projector" aria-haspopup="dialog"
        title="Open projector and choose a pattern" onClick={()=>setOpen(true)}>
        <Tube {...{film,time}} still={paused||open}/>
        <svg viewBox="0 0 20 20" className="tt-expand" aria-hidden="true">
          <path d="M3 8V3H8M12 3H17V8M17 12V17H12M8 17H3V12" fill="none" stroke="currentColor" strokeWidth="2"/>
        </svg>
      </button>
    </div>
    {open&&<Projector {...{film,setFilm,paused,setPaused,time}} onClose={()=>setOpen(false)}/>}
  </>;
}
