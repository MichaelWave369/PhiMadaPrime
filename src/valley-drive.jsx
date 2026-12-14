import React,{useId} from "react";
import {Face,accent,complexion} from "./valley-cast.jsx";
import {number} from "./living-office.mjs";

// All lighting follows the displayed fictional minute, including when scrubbing.
export function daylight(minute){
  const t=minute%1440;
  return t<360||t>=1140?"night":t<480?"dawn":t<1000?"day":"sunset";
}
const skies={
  dawn:["#7c83b4","#f9a280","#ffdc97","#a46e7a","#784e64","#77608a"],
  day:["#438ca9","#96d9d9","#ffebba","#718d9b","#416374","#4d98a8"],
  sunset:["#664778","#f47961","#ffc06d","#9b5261","#4f3453","#904f62"],
  night:["#191736","#3b3f76","#9671a0","#33315a","#21203d","#323459"]
};

// A continuous skyline behind the study windows and the coast road.
export function Bay({light,x=0,y=0,width=360,height=120}){
  const id=useId(),night=light==="night",day=light==="day";
  const [top,mid,wash,hills,city,water]=skies[light];
  const sunY=night?25:day?30:62;
  return <svg {...{x,y,width,height}} viewBox="0 0 360 120" preserveAspectRatio="none"
    fill="none" stroke="none" overflow="hidden">
    <defs>
      <linearGradient id={id} x2="0" y2="1">
        <stop stopColor={top}/><stop offset=".65" stopColor={mid}/><stop offset="1" stopColor={wash}/>
      </linearGradient>
    </defs>
    <rect width="360" height="97" fill={`url(#${id})`}/>
    {night&&Array.from({length:44},(_,k)=>
      <circle key={k} cx={k*61%359} cy={k*k*3%58+4} r={k%4?.62:1.04} fill="#ffe8b8"/>)}
    <g transform={`translate(272 ${sunY})`} fill="#fff3c2">
      <circle r="34" opacity=".12"/><circle r="24" opacity=".17"/><circle r="16"/>
      {night&&<path d="M-5-15A16 16 0 0 1 14 8Q-5 10-5-15" fill="#504c83"/>}
    </g>
    <g className="sv-clouds" fill={night?"#9389b4":"#ffedcf"} opacity={night?.23:.63}>
      <path d="M-4 29Q4 21 19 23Q39 4 58 24Q72 22 93 29Z M177 24Q190 17 198 19Q212 11 228 24Z"/>
      <path d="M238 45Q249 37 259 41Q278 31 300 44Q308 37 335 44Z M95 43Q113 32 132 42Z"/>
    </g>
    <path d="M0 51L31 61 60 46 109 70 149 62 166 66 211 49 236 63 259 60 302 77 330 56 360 65V97H0Z" fill={hills}/>
    <path d="M0 63L47 76 70 68 103 79 146 76 164 86 218 72 251 82 290 81 360 66V99H0Z" fill={city} opacity=".53"/>
    <g fill={city}>
      {[0,1].map(n=><g key={n} transform={`translate(${n?298:168} 0)`}>
        {Array.from({length:8},(_,k)=>{
          const h=13+((k+3*n)*19%27);
          return <g key={k} transform={`translate(${k*8} ${96-h})`}>
            <rect width="9" height={h}/>{k%3===1&&<path d="M2 0L4-11 7 0Z"/>}
            <path className={k%3===2?"sv-glint":undefined} d="M2 4h6M2 8h3M2 12h6" stroke={day?"#98b8b7":"#ffce83"} strokeWidth="1.6" strokeDasharray="1.8 1.6"/>
          </g>;
        })}
      </g>)}
    </g>
    <path d="M0 95H360V120H0Z" fill={water}/>
    <path d="M12 108h45m4 5h13m38-12h32m33 7h49m-7-7h28m14 13h27m19-11h42M20 100h18" stroke="#dfdcbe" opacity=".55"/>
    <path className="sv-shimmer" d="M251 97h43m-39 3h22m3 0h8m-28 4h24m-18 4h12m-11 3h14m-11 4h4" stroke={night?"#ffa962":"#fff4c5"} strokeWidth="1.7"/>
    <g stroke={night?"#402646":"#883e41"} strokeWidth="1.4" fill={night?"#7e3d52":"#d66445"}>
      <path d="M-4 76Q20 74 43 36Q81 112 128 36Q154 78 205 84" fill="none"/>
      <path d="M50 49V79M60 61V79M70 69V79M80 73V79M90 73V79M100 69V79M110 61V79M120 50V79M29 56V79M17 68V79M144 56V79M155 66V79M166 72V79" fill="none" strokeWidth=".9"/>
      {[42,127].map(x=><g key={x} transform={`translate(${x} 0)`}>
        <path d="M-5 101L-4 31H-1V36H3V31H6L7 101H3V76H-1V101Z M-1 42V54H3V42Z M-1 60V71H3V60Z" fillRule="evenodd"/>
        <path d="M-9 102H11V96H-9Z" fill={city}/>
        <path d="M-3 30h2m5 0h2" stroke="#ffd191" strokeWidth="2"/>
      </g>)}
      <path d="M-5 78H222V83H-5Z"/><path d="M0 79H212" stroke="#ffe299" strokeWidth="1.3" strokeDasharray="2 4"/>
    </g>
    <g className="sv-ferry">
      <g stroke="#402938" strokeLinejoin="round" strokeWidth="1.2">
        <path d="M-19 109L-38 111M-22 112H-29" stroke="#fff1cc" opacity=".75"/>
        <path d="M-13 105V98H-6V94H6L9 98H12V105Z" fill="#ffe3ae"/>
        <path d="M-7 98H9M-11 101H10" strokeWidth="2.2" strokeDasharray="3 1.8"/>
        <path d="M-17 104H17L12 110H-14Z" fill="#b5493b"/>
        <path d="M-16 110H14" stroke="#f9dfaf"/>
      </g>
    </g>
    {!night&&<g className="sv-gulls" stroke="#532d43" strokeWidth="1.5" strokeLinecap="round">
      {[[0,0],[14,-6],[20,4]].map(([x,y])=><g transform={`translate(${x} ${y})`} key={x}>
        <path d="M-5-2Q-1-2 0 1Q2-2 5-2"/>
      </g>)}
    </g>}
  </svg>;
}

function Tire({x}){
  return <g transform={`translate(${x} 0)`} stroke="#261d2a">
    <circle r="15" fill="#342e38"/><circle r="11" fill="#cebb9e"/>
    <g className="sv-tire">
      {[0,60,120].map(a=><path d="M-9 0H9" key={a} transform={`rotate(${a})`} stroke="#6c6170" strokeWidth="3"/>)}
      <path d="M-5-6L1-9" stroke="#ffeec1" strokeWidth="2"/>
    </g>
    <circle r="3.5" fill="#edd6b3"/>
  </g>;
}
function Convertible({i,night}){
  return <g stroke="#362134" strokeWidth="1.75" strokeLinejoin="round">
    <ellipse cx="5" cy="13" rx="89" ry="5" stroke="none" fill="#251628" opacity=".55"/>
    <Tire x={-55}/><Tire x={55}/>
    <g className="sv-suspension">
      <path d="M-61-17L-42-30H38L76-25V-10Z" fill="#633a48"/>
      <path d="M-31-21L-36-39Q-37-45-29-46H-23L-17-23" fill="#bf946e"/>
      <path d="M-7-21L-13-42Q-11-48-3-47L4-45L11-23Z" fill="#ffdaa0"/>
      <path d="M-2-24Q-6-43 4-44L8-46L18-43L26-23" fill={accent(i)}/>
      <g transform="translate(13 -44) scale(-.91 .91)"><Face i={i}/></g>
      <path d="M40-39L32-22" strokeWidth="4" strokeLinecap="round"/>
      <path d="M3-36Q7-41 12-36L20-30 34-37 39-31 20-20H10L3-28" fill={accent(i)}/>
      <path d="M33-35Q43-41 41-32L36-30Z" fill={complexion(i)}/>
      <path d="M29-49L58-26 41-24Z" fill="#b9e8df" fillOpacity=".62"/>
      <path d="M27-49L55-27" strokeWidth="3"/>
      <path d="M-84-23L-76-32H-54L-46-27 21-27 41-30 79-24Q94-20 95-10L92 5H74C72-22 38-22 37 5H-37C-39-22-72-22-73 5H-86L-89-10Z" fill="#bd4045"/>
      <path d="M-81-22L-50-23 -18-20 50-24 81-21 24-17-31-17Z" fill="#ff986d" stroke="none"/>
      <path d="M-32-24L-28-3H28L36-26" fill="#ae3741" strokeWidth="1"/>
      <path d="M-27-16h9M-33 1h67M-88-1h14m150 0h19" stroke="#ffdaa3" strokeWidth="2.4"/>
      <path d="M-87-19h11v7h-13M81-18L94-14 92-9 84-10Z" fill="#ffe29d"/>
      <path d="M31-26l-6-7h11l4 7Z" fill="#9f3944"/>
      <text x="4" y="-7" textAnchor="middle" fontSize="10" stroke="none" fill="#ffdfad" fontFamily="monospace" fontWeight="bold">Φ {number(i)}</text>
      {night&&<path d="M89-14L210-25V13L89-8Z" stroke="none" fill="#ffe48f" opacity=".34"/>}
    </g>
  </g>;
}
export function CoastRoad({i,light,film=false}){
  const night=light==="night";
  return <g data-ride={i+1}>
    <Bay light={light} height={135}/>
    <path d="M0 129H360V180H0Z" fill={night?"#262138":"#51495a"}/>
    <g className="sv-road">
      {[0,120,240,360].map(x=><g key={x} transform={`translate(${x} 0)`}>
        <path d="M4 130V104M64 130V104" stroke="#534052" strokeWidth="5"/>
        <path d="M0 106H120M0 120H120" stroke="#594151" strokeWidth="4"/>
        <path d="M0 104H120M0 118H120" stroke="#e7b985" strokeWidth="1.6"/>
        <path d="M10 172H86" stroke="#f8c66c" strokeWidth="3"/>
        <path d="M0 130H120" stroke="#f4ddad" strokeWidth="2"/>
      </g>)}
    </g>
    <g transform={film?"translate(266 143) scale(.87)":"translate(171 143) scale(1.23)"}>
      <Convertible i={i} night={night}/>
    </g>
  </g>;
}
