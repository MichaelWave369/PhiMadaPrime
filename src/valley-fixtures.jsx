import React,{useId} from "react";
import {DogWalk,WindowCat} from "./valley-animals.jsx";
import {Steam} from "./valley-hands.jsx";

function Fan({x,y,size=1}){
  return <g transform={`translate(${x} ${y}) scale(${size})`} stroke="#46333e" strokeLinejoin="round" strokeWidth="1.6">
    <path d="M-4 11H4L6 23H13V27H-13V23H-6Z" fill="#83afa3"/>
    <circle r="18" fill="#41726f"/>
    <g className="sv-fan">
      {[0,120,240].map(a=><path key={a} transform={`rotate(${a})`} d="M-1 0Q-17-18 3-15Q12-14 1 2Z" fill="#ffdf9e" stroke="none"/>)}
    </g>
    <path d="M-17 0H17M0-17V17M-12-12L12 12M-12 12L12-12" opacity=".6"/>
    <circle r="13" stroke="#c2caae" opacity=".62" fill="none"/>
    <circle r="3.8" fill="#edf4d3"/>
    <path d="M-14-7Q-7-20 8-14" stroke="#ffe4a7" fill="none"/>
  </g>;
}

function Lamp({occupied}){
  return <g transform="translate(87 36)" stroke="#48313a" strokeWidth="1.6" strokeLinejoin="round">
    <path d="M-5 29H14M5 29L11 11 0-12" strokeWidth="4" fill="none"/>
    <path d="M-5 28H14M5 29L11 11 0-12" fill="none" stroke="#bb815c" strokeWidth="2"/>
    <circle cx="11" cy="11" r="3" fill="#c08c61"/>
    <path d="M-10-6Q-6-18 4-12L5 2Z" fill="#42796f"/>
    {occupied&&<>
      <path d="M-9-5L4 2 3 31H-34Z" fill="#ffdf87" opacity=".22" stroke="none"/>
      <path d="M-9-5L4 2" stroke="#fff8c1" strokeWidth="2.3"/>
    </>}
  </g>;
}
function Photo({i}){
  return <g transform={`translate(91 17) rotate(${i%2?7:-5})`}>
    <path d="M-14 0H14V27H-14Z" fill="#fff2cc" stroke="#885b54"/>
    <path d="M-11 3H11V21H-11Z" fill={i%2?"#c6716a":"#6996a4"}/>
    <circle cx="5" cy="9" r="4" fill="#ffdf92"/>
    <path d="M-11 16L-6 9 4 17 11 13V21H-11Z" fill="#48615c"/>
    <path d="M-5-2H5V2H-5Z" fill="#e4af68"/>
  </g>;
}

// Placed behind the monitor and person. The keyboard and chair keep their pivots.
export function Cubicle({i,occupied}){
  const id=useId(),prop=(i+(i>5?1:0))%3;
  return <g>
    <defs>
      <radialGradient id={id} cx=".36" cy=".64" r=".7">
        <stop stopColor="var(--sv-pool,#ffdfa5)" stopOpacity={occupied?".87":".2"}/>
        <stop offset="1" stopColor="var(--sv-pool,#ffdfa5)" stopOpacity="0"/>
      </radialGradient>
    </defs>
    <rect width="176" height="156" fill="var(--sv-carpet,#817466)"/>
    <path d="M0 0H176V106H0Z" fill="var(--sv-fabric,#d8c6a9)"/>
    <path d="M0 0H176V106H0Z" fill={`url(#${id})`}/>
    <path d="M0 6H176M2 0V113M174 0V113" stroke="#ffe4af" strokeWidth="2.4" opacity=".55"/>
    <path d="M0 0H176V116H0ZM0 106H176" stroke="#533844" strokeWidth="2.6" fill="none"/>
    <path d="M0 108H176V115H0Z" fill="#a5654b"/>
    <path d="M0 1H176" stroke="#59424b" strokeWidth="4"/>
    <path d="M0 4H176M0 109H176" stroke="#f5bc77" strokeWidth="2"/>
    <path d="M6 11H36V14H6ZM140 11H170V14H140Z" fill="#6a3544" opacity=".25"/>
    {prop===0?<Lamp occupied={occupied}/>:prop===1?<Photo i={i}/>:<Fan x={90} y={48} size={.68}/>}
  </g>;
}

// Time the physical details of the painted appliances in floor.jpg in sheet space.
export function CommonRoom(){
  return <g>
    <DogWalk/>
    <WindowCat x={1064} y={837}/>
    <Steam x={79} y={518}/><Steam x={169} y={535}/>
    <path className="sv-brew" d="M76 511V521" stroke="#442434" strokeWidth="2.5" strokeDasharray="4 5"/>
    <g fill="#cbf7ff" stroke="#f4fff5" strokeWidth=".9">
      {[[-6,2.5],[3,3.1],[7,1.5]].map(([x,r],k)=>
        <circle key={k} className="sv-bubble" cx={275+x} cy="522" r={r} style={{animationDelay:-k*.92+"s"}}/>)}
    </g>
    <Fan x={887} y={493} size={1.36}/>
    <path d="M855 529H922V537H855ZM861 537L870 547V537M916 537L907 547V537" fill="#a46447" stroke="#633641" strokeWidth="2"/>
    <path d="M855 530H921" stroke="#ffd596" strokeWidth="2"/>
    {[368,418,712,763].map((x,k)=><g key={x} transform={`translate(${x} 450)`}>
      <path className="sv-disks" d="M0 0H28M0 20H28M0 40H28M0 60H28" stroke={k%2?"#fdb764":"#79e5c2"}
        strokeWidth="2.7" strokeDasharray="2 6 4 7" style={{animationDelay:-k*.24+"s"}}/>
    </g>)}
    <path className="sv-disks" d="M669 504H695M966 468H1016" stroke="#ffc359" strokeDasharray="3 6" strokeWidth="3"/>
    <path d="M965 469H1017" stroke="#392c46" strokeWidth="13"/>
    <text x="991" y="473" textAnchor="middle" fontFamily="monospace" fontWeight="bold" fill="#ffd895" fontSize="11" letterSpacing="1.4">PLAY</text>
    <path className="sv-coin" d="M985 554H987M998 554H1000" stroke="#ffcf78" strokeLinecap="round" strokeWidth="4"/>
  </g>;
}
