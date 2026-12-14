import React,{useId} from "react";
import {Bay} from "./valley-drive.jsx";
import {Plant} from "./valley-props.jsx";
import {Clock,Meter} from "./valley-screens.jsx";
import "./valley-marquee.css";

// Two views out onto the same bay as the studio and the Coast Road.
// The Office and Gauntlet share a session-only light. The town owns its clock.
export function BayLight({light,onLight}){
  return <label>Bay light
    <select value={light} onChange={e=>onLight(e.target.value)}>
      <option value="dawn">Dawn</option>
      <option value="day">Day</option>
      <option value="sunset">Sunset</option>
      <option value="night">Night</option>
    </select>
  </label>;
}

function Stereo(){
  return <g transform="translate(978 103)" stroke="#322633" strokeWidth="2" strokeLinejoin="round">
    <path d="M14 0L-9-38M25 0V-10H79V0" fill="none" strokeWidth="3.5"/>
    <path d="M13-3L-8-38M27-9H78" stroke="#fde2ba" strokeWidth="1.3"/>
    <path d="M-3 2L4-3H101L105 2V37H-3Z" fill="#8b7772"/>
    <rect x="-5" y="1" width="108" height="37" rx="3" fill="#423846"/>
    <path d="M0 4H98" stroke="#a39990"/>
    {[14,84].map(x=><g key={x} transform={`translate(${x} 20)`}>
      <circle r="14" fill="#241e2b" stroke="#bca083"/>
      <circle r="10" className="sv-cone" fill="#645966"/>
      <circle r="4.5" fill="#d29868"/>
    </g>)}
    <rect x="31" y="7" width="36" height="15" fill="#222b39"/>
    <g transform="translate(33 8) scale(1 .6)"><Meter color="#ffcb6a"/></g>
    <path d="M33 27H65M33 31H65" stroke="#e3c196" strokeDasharray="4 2"/>
  </g>;
}

export function Marquee({light,title="ΦMADA PRIME",subtitle="SILICON VALLEY   •   1995",badge="DECK",value}){
  const id=useId();
  return <svg className="sv-marquee" data-light={light} aria-hidden="true" viewBox="0 0 1104 158" preserveAspectRatio="none">
    <defs>
      <linearGradient id={id} x2="0" y2="1">
        <stop stopColor="#efb475"/><stop offset=".09" stopColor="#ae664b"/>
        <stop offset=".55" stopColor="#80433d"/><stop offset="1" stopColor="#492639"/>
      </linearGradient>
      <linearGradient id={id+"-ivory"} x2="0" y2="1">
        <stop stopColor="#e5a860"/><stop offset=".28" stopColor="#ffe7a8"/>
        <stop offset=".68" stopColor="#fff2c9"/><stop offset="1" stopColor="#e3a96a"/>
      </linearGradient>
    </defs>
    <rect width="1104" height="158" fill="#412536"/>
    <Bay x={5} y={4} width={432} height={136} light={light}/>
    <Bay x={591} y={4} width={508} height={136} light={light}/>
    <path d="M10 5H58L19 134H10ZM67 5H79L38 134H28ZM894 5H918L876 134H853ZM924 5H932L890 134H884Z" fill="#fff6d7" opacity=".12"/>
    <path d="M0 136H1104V158H0Z" fill={`url(#${id})`} stroke="#442334" strokeWidth="3"/>
    <path d="M1 138H1103M2 152H1102" stroke="#f9c584" strokeWidth="2"/>
    <path d="M4 135V4H1100V135" stroke="#412c36" strokeWidth="10" fill="none"/>
    <path d="M7 135V8H1097V135" stroke="#fcc282" strokeWidth="2" fill="none"/>
    <Plant x={39} y={139} size={1.18}/>
    <Stereo/>
    <g stroke="#432938" strokeWidth="3">
      <path d="M268 1H836V22L856 42V116L836 136V157H268V136L248 116V42L268 22Z" fill={`url(#${id})`}/>
      <path d="M278 9H826V27L846 47V111L826 131V149H278V131L258 111V47L278 27Z" fill="#42293b" stroke="#f6bf7a"/>
      <path d="M363 17H741L753 30V128L741 141H363L351 128V30Z" fill={`url(#${id}-ivory)`} stroke="#af6b43"/>
      <path d="M375 25H729Q729 40 745 40V118Q729 118 729 133H375Q375 118 359 118V40Q375 40 375 25Z" fill="none" stroke="#a66d4d" strokeWidth="1.8"/>
      {[307,797].map(x=><g key={x} transform={`translate(${x} 79)`} stroke="#d69463">
        <path d="M-20-52H20M-20 52H20M-12-58H12M-12 58H12" strokeWidth="2"/>
        <circle r="36" fill="#26363b"/><circle r="32" fill="#204441" stroke="#ffe3a1" strokeWidth="1.5"/>
      </g>)}
    </g>
    <g transform="translate(307 79)"><Clock/></g>
    <g textAnchor="middle" fontWeight="bold" fill="#542b36">
      <text x="552" y="84" fontFamily="Georgia,serif" fontSize={title.length>9?38:46} letterSpacing="2.6">{title}</text>
      <path d="M395 99H709" stroke="#af734d" strokeWidth="1.5"/>
      <text x="552" y="119" fontFamily="monospace" fontSize="14" letterSpacing="2.8">{subtitle}</text>
      <text x="797" y="72" fill="#ffe9ad" fontFamily="monospace" fontSize="12" letterSpacing="1.4">{badge}</text>
      <text x="797" y="98" fill="#fff5cf" fontSize="25" fontFamily="Georgia,serif">{value}</text>
    </g>
  </svg>;
}
