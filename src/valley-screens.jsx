import React from "react";

// Tiny decorative programs. No runtime inputs, file paths or task text.
export function Meter({color}){
  return [7,14,10,16,6,12,9].map((height,k)=>
    <rect key={k} x={4+k*3.5} y={20-height} width="2.4" height={height}
      style={{"--tempo":(.28+(k*9%7)*.053)+"s"}} className="sv-vu" stroke="none" fill={color}/>);
}
const palette=["#9dfacf","#ffd584","#87deff","#fcada7","#cdbbff","#d9f397"];
const programs=[
  <path d="M4 5h15m2 0h5M4 9h7m2 0h10M4 13h17M4 17h6m2 0h5" strokeWidth="1.6"/>,
  <path d="M4 4h24v15H4zM5 8h22M12 8v11M7 11h3m5 0h8M7 15h3m5 0h11"/>,
  <path d="M4 12h3l4-8 4 15 3-12 3 8 3-4h4" strokeWidth="1.8"/>,
  <path d="M6 8L16 3l10 5v8l-10 4-10-4ZM6 8l10 4 10-4m-10 4v8"/>,
  <path d="M6 4h6v5H6ZM20 4h6v5h-6ZM13 15h6v5h-6ZM9 9v3h14V9m-7 3v3"/>,
  <path d="M4 4h24v15H4ZM5 17l6-7 5 5 4-4 7 7M19 7l-2 2" strokeWidth="1.6"/>,
  <path d="M4 5h13v10H4ZM14 10h13v10H14ZM4 8h13m-3 5h13"/>,
  <path d="M5 4h21M6 7v12h6V7m4 0h10m-10 4h7m-7 4h11m-11 4h5" strokeWidth="1.6"/>,
  <path d="M4 18h24M5 15l5-6 3 3 5-8 5 4 4-4M5 4v14" strokeWidth="1.6"/>,
  <path d="M15 3a8 8 0 1 0 8 8h-8ZM18 3v5h5Z" strokeWidth="1.6"/>,
  <path d="M6 5l6 6-6 6m9 0h11" strokeWidth="2.6"/>,
  <Meter color="#d9f397"/>
];
export function Phosphor({i}){
  const color=palette[i%6];
  return <g data-program={i+1}>
    <rect x="1" y="1" width="30" height="29" rx="3" fill={i%2?"#322936":"#1f3941"}/>
    <g stroke={color} strokeWidth="1.2" fill="none">{programs[i]}</g>
    <path d="M4 23h19" className="sv-line" stroke={color} strokeWidth="1.45"/>
    <rect x="4" y="25" width="4" height="2.5" fill={color} className="sv-cursor"/>
  </g>;
}

// Same coordinate system as the original floor. This overlay never takes clicks.
export function ConsoleArt(){
  return <svg className="sv-console-art" aria-hidden="true" viewBox="0 0 1152 864">
    <g transform="translate(216 105)">
      <circle r="31" fill="#84503e" stroke="#523440" strokeWidth="2"/>
      <circle r="26" fill="#ffe4ad" stroke="#c89058" strokeWidth="2"/>
      {Array.from({length:12},(_,i)=><path key={i} transform={`rotate(${i*30})`} d="M0-24v4" stroke="#5b3641" strokeWidth={i%3?1.4:2.8}/>)}
      <path d="M-12-6L0 0 11-13" fill="none" stroke="#493038" strokeLinejoin="round" strokeLinecap="round" strokeWidth="3"/>
      <path className="sv-second" d="M0 4V-19" stroke="#c15c42" strokeWidth="1.6"/>
      <circle r="2.6" fill="#6d3440"/>
    </g>
    <g transform="translate(940 105)">
      <path d="M-27-30H27V30H-27Z" fill="#224649" stroke="#693f39" strokeWidth="4"/>
      <path d="M-23-26H23V26H-23Z" fill="none" stroke="#dcb270" strokeWidth="1.4"/>
      <g fill="none" stroke="#ffce74" strokeWidth="1.5">
        {[0,30,60,90,120,150].map(a=><ellipse key={a} rx="18" ry="7.5" transform={`rotate(${a})`}/>)}
      </g>
      <circle r="4" fill="#fff4bd"/>
    </g>
    <g transform="translate(473 446) scale(1.8 1.49)">
      <rect width="31" height="23" rx="1" fill="#18363a"/>
      <Meter color="#96e6ac"/>
    </g>
    <g transform="translate(581 458)">
      <rect x="-30" y="-19" width="60" height="38" rx="2.5" fill="#123637"/>
      <g stroke="#b4f2bc" fill="none" strokeWidth="1.25">
        <circle r="12"/><ellipse rx="5" ry="12"/><ellipse rx="12" ry="5"/>
        <ellipse className="sv-orbit" rx="16" ry="6.5" stroke="#66e4c7" transform="rotate(-23)"/>
        <circle className="sv-orbit" cx="16" r="2.25" fill="#ffdc83" stroke="none"/>
      </g>
    </g>
    <g transform="translate(633 446)">
      <rect width="56" height="34" rx="2" fill="#19363c"/>
      <path d="M4 17h5l3-6 3 12 4-18 4 24 3-13h5l3-5 3 9 4-13 4 18 3-8h4" stroke="#87b2ab" strokeWidth="1.5" fill="none"/>
      <path className="sv-trace" d="M0 3V31" stroke="#a7f4bb" strokeWidth="2.3"/>
    </g>
    <g transform="translate(991 508)">
      <rect x="-29" y="-20" width="58" height="40" rx="4" fill="#252844"/>
      <path d="M-28 17L-9 0 4 12 14 5 28 18Z" fill="#585399"/>
      <path d="M-28 18L-14 9 9 16 22 7 28 13V18Z" fill="#a05c88"/>
      <circle cx="15" cy="-6" r="7" fill="#ffc984"/>
      <path d="M-22-13h2m16 2h2m-21 14h2m41-17h2" stroke="#bcf4ff" strokeWidth="2"/>
      <path className="sv-comet" d="M-4 3L9 0-4-3-2 0Z" fill="#a5f9dc"/>
    </g>
  </svg>;
}
