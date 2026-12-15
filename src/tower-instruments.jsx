import React from "react";

// Local illustrations. Only the layer demonstration supplies changing values.
// The other rooms have deliberately decorative instruments.
const mint="#9bffda",gold="#ffd780",blue="#89d4e8";
const dark="#1a202e",ink="#422438";

function Coil({x,y}){
  return <g transform={`translate(${x} ${y})`}>
    <circle r="31" fill="#242632" stroke="#b28162" strokeWidth="3"/>
    <g className="tc-blades">
      {Array.from({length:8},(_,k)=><path key={k} transform={`rotate(${k*45})`}
        d="M-2-7Q-18-14-8-26Q-1-29 5-25Q-6-18 3-7Z" fill="#76c5bb" stroke="#93ebce"/>)}
    </g>
    <circle r="9" fill="#ffc36e" stroke="#543542" strokeWidth="2"/><circle r="4" fill="#8c5346"/>
  </g>;
}
function Disk(){
  return <g transform="translate(43 25)" stroke={ink} strokeWidth="2">
    <path d="M0 11L16 0H126L116 11V86H0Z" fill="#eed6aa"/>
    <path d="M116 11L126 0V76L116 86Z" fill="#957062"/>
    {[15,38,61].map((y,i)=><g key={y} transform={`translate(5 ${y})`}>
      <rect width="106" height="20" rx="2" fill="#a68c78"/>
      <rect x="4" y="4" width="74" height="10" rx="2" fill="#413747"/>
      <path d="M9 9H68" stroke="#1f1f2d" strokeWidth="4"/>
      <path d="M5 17H80M83 6H101" stroke="#f6dcac"/>
      <rect x="87" y="10" width="10" height="6" rx="1" className="tc-read" style={{animationDelay:(-.32*i)+"s"}} fill={i===2?gold:mint}/>
    </g>)}
  </g>;
}
function Chips(){
  return <g transform="translate(235 33)" stroke="#24343c" strokeWidth="1.8">
    {[0,1].map(n=><g key={n} transform={`translate(${n*10} ${n*35})`}>
      <path d="M0 0H127V36H0Z" fill="#428578"/>
      <path d="M5 31H47M53 31H121" stroke="#f8cf7e" strokeDasharray="3 2" strokeWidth="6"/>
      {Array.from({length:6},(_,i)=><g key={i} transform={`translate(${6+i*20} 5)`}>
        <path d="M1-2H14M1 21H14" stroke="#ffd58b" strokeDasharray="2 2"/>
        <rect width="15" height="19" fill="#252639" rx="1.5"/>
        <path d="M2 3H12M2 6H8" stroke="#867a75" strokeWidth="1.5"/>
        <circle cx="4" cy="15" r="1.3" fill="#eabf7f" stroke="none"/>
      </g>)}
    </g>)}
  </g>;
}
function Board(){
  return <g transform="translate(437 30)" stroke={ink} strokeWidth="2" strokeLinejoin="round">
    <path d="M-6-5V83H7M-14-5H-1" fill="none" strokeWidth="5" stroke="#ffc678"/>
    <path d="M0 0H132V72H0Z" fill="#557a65"/>
    <path d="M16 75H39M46 75H110" strokeWidth="8" strokeDasharray="3 1" stroke="#eaba69"/>
    <path d="M3 10L12 3H121L130 9V56L119 66H14L3 54Z" fill="#684a51"/>
    <path d="M6 9H126M6 57H125" stroke={gold} strokeDasharray="12 3"/>
    <Coil x={36} y={34}/><Coil x={96} y={34}/>
  </g>;
}
function Flow({from}){
  return <g transform={`translate(${from} 66)`} fill="none">
    <path d="M0 0H49" stroke="#5e8a83" strokeWidth="6"/>
    <path d="M0 0H49" stroke={mint} strokeWidth="4" strokeDasharray="7 11" className="tc-bits"/>
    <path d="M43-7L51 0L43 7" stroke={gold} strokeWidth="3"/>
  </g>;
}
export function StreamBus({frame}){
  return <g className="tc-bus" data-route={frame.reuse?"reuse":"stage"}>
    <g className="tc-stage"><Disk/><Flow from={176}/><Chips/><Flow from={380}/></g>
    <Board/>
    <g fontWeight="bold" textAnchor="middle" fontFamily="monospace" fontSize="15" letterSpacing="1.7">
      <text x="105" y="136" fill={blue}>SSD</text>
      <text x="303" y="136" fill={blue}>RAM</text>
      <text x="502" y="136" fill={mint}>VRAM</text>
    </g>
    {frame.reuse&&<g fill="none" stroke={mint} strokeWidth="3">
      <path className="tc-bits" strokeDasharray="7 7" d="M432 118H426Q415 118 415 107V30Q415 14 432 14H569Q588 14 588 30V103Q588 118 573 118H557"/>
      <path d="M564 111L557 118L564 125"/>
    </g>}
  </g>;
}
function Antenna(){
  return <g transform="translate(104 99)" stroke={ink} strokeWidth="2">
    <path d="M-18 32L0-5 18 32Z" fill="#bd8668"/>
    <rect x="-32" y="28" width="64" height="9" rx="3" fill="#8b6767"/>
    <g className="tc-dish">
      <path d="M-35-65Q-51 5 34-5Z" fill="#e9c596"/>
      <path d="M-35-65Q-2-19 34-5" stroke="#fff2b4" strokeWidth="4"/>
      <path d="M-16-14L34-64M-34-64H34V-5" stroke="#e7b47f" fill="none" strokeWidth="3"/>
      <rect x="25" y="-70" width="19" height="13" rx="4" transform="rotate(-40 35 -63)" fill="#c06d57"/>
      {[0,1,2].map(i=><path key={i} d={`M${37+i*8} -76q11-1 13 13`} transform={`translate(0 ${-i*4})`}
        stroke="#f5df9b" strokeWidth="2.8" fill="none" className="tc-whisper" style={{animationDelay:(i*.3)+"s"}}/>)}
    </g>
    <circle r="9" fill="#e8b780"/><circle r="4" fill="#85534b"/>
  </g>;
}
export function Receiver(){
  return <>
    <path d="M0 107L39 86 84 95 122 61 180 100 204 92 243 134H389L456 83 492 95 536 57 610 105V150H0Z" fill="#31515d"/>
    <path d="M0 119L51 104 99 118 130 101 241 146H391L446 124 510 100 544 119 610 94V154H0Z" fill="#3f6a68"/>
    <Antenna/>
    <g transform="translate(608 0) scale(-1 1)"><Antenna/></g>
    <g transform="translate(303 77)" fill="none" stroke={mint}>
      <circle r="63" fill="#132f37" stroke="#ddab72" strokeWidth="3"/>
      {[18,37,55].map(r=><circle key={r} r={r} opacity=".55"/>)}
      <path d="M-58 0H58M0-58V58M-41-41L41 41M-41 41L41-41" opacity=".46"/>
      <g className="tc-scan">
        <path d="M0 0L-34-45A56 56 0 0 1 0-56Z" fill="#71fbaa" stroke="none" opacity=".22"/>
        <path d="M0 0V-56" strokeWidth="2.6"/>
      </g>
      {[[26,18],[-23,-27],[6,-37]].map(([cx,cy],i)=>
        <circle key={cx} {...{cx,cy}} className="tc-whisper" style={{animationDelay:(-i*.77)+"s"}} r="3.8" fill={gold}/>)}
      <circle r="4" fill="#e2ecb4"/>
    </g>
    <g fontFamily="Georgia,serif" textAnchor="middle" fontSize="24" fill={gold}><text x="203" y="67">Ξ</text><text x="404" y="67">Φ</text></g>
  </>;
}
export function PatchBay(){
  return <>
    {[23,494].map((x,i)=><g key={x} transform={`translate(${x} 19)`}>
      <rect width="90" height="115" rx="5" fill="#9e745a" stroke="#ffc178" strokeWidth="2"/>
      {Array.from({length:4},(_,k)=><g key={k} transform={`translate(4 ${k*27+5})`}>
        <rect width="82" height="23" rx="2" fill="#433746" stroke={dark} strokeWidth="2"/>
        <path d="M6 6H29M6 11H29M6 16H29" stroke="#b0886b" strokeWidth="2"/>
        {[42,56,70].map((cx,n)=><circle key={cx} cy="11.5" r="4" cx={cx}
          className="tc-whisper" style={{animationDelay:-(k*.6+n*.33+i*.15)+"s"}} fill={n?mint:gold}/>)}
      </g>)}
    </g>)}
    {["M120 76H491","M177 76C212 76 209 31 242 31H361C397 31 397 76 427 76","M226 76C258 76 250 119 284 119H388C429 119 423 76 462 76"].map((d,i)=>
      <g key={d} fill="none" stroke={[blue,mint,gold][i]}>
        <path d={d} strokeWidth="4" opacity=".57"/>
        <path className="tc-patch" d={d} strokeDasharray="9 79" strokeWidth="5"/>
      </g>)}
    {[[146,76],[192,76],[249,31],[306,31],[355,31],[263,76],[320,76],[389,76],[452,76],[300,119],[356,119],[391,119]].map(([x,y])=>
      <g key={x} transform={`translate(${x} ${y})`}>
        <circle r="10" fill={dark} stroke={y===76?blue:y===31?mint:gold} strokeWidth="3"/>
        <circle r="4" fill="#fcedbc"/>
      </g>)}
  </>;
}
export function Plans(){
  return <>
    <path d="M8 6H598V146H8Z" fill="#ab7156" stroke="#67413b" strokeWidth="6"/>
    {Array.from({length:25},(_,i)=><path key={i} d={`M${10+24*i} 10v132`}
      stroke="#eac187" opacity=".47" strokeWidth="5" strokeDasharray="1 8"/>)}
    {["#ffe4ad","#80c2b2","#f1aa91","#fff2c6"].map((color,i)=>
      <g key={color} transform={`translate(${43+i*142} 24) rotate(${[-6,4,-3,6][i]} 46 50)`}>
        <path d="M5 6H101V106H5Z" fill="#552237" opacity=".34"/>
        <path d="M0 0H96V85L81 100H0Z" fill={color} stroke={ink} strokeWidth="2"/>
        <path d="M81 100V85H96" fill="#d1a978" stroke={ink} strokeWidth="1.6"/>
        <path d="M12 20H51M12 30H83M12 78H64M12 87H50" stroke="#744847" strokeWidth="3.5"/>
        {i%2?<path d="M15 65L28 49 44 57 66 39 80 54" fill="none" stroke="#44626a" strokeWidth="5"/>:
          <path d="M12 41H37V66H12ZM45 44H83M45 54H79M45 64H68" stroke="#57465a" strokeWidth="3" fill="none"/>}
        <path d="M18 12L31 6" stroke="#fff8d3" strokeWidth="7"/>
      </g>)}
    <path d="M92 26L233 56 369 23 521 49" fill="none" stroke="#b73a47" strokeWidth="2.8"/>
    {[[92,26],[233,56],[369,23],[521,49]].map(([cx,cy])=><circle key={cx} r="6" {...{cx,cy}} stroke="#68233b" fill="#ee6651" strokeWidth="2"/>)}
    <g transform="translate(320 83)">
      <g className="tc-lens">
        <path d="M16 19L46 48" stroke={ink} strokeWidth="14" strokeLinecap="round"/>
        <path d="M16 19L43 46" stroke="#bd794a" strokeWidth="8" strokeLinecap="round"/>
        <circle r="28" stroke={ink} fill="#458492" fillOpacity=".42" strokeWidth="7"/>
        <circle r="28" stroke={gold} fill="none" strokeWidth="3"/>
        <path d="M-20-1Q-18-17-5-20" stroke="#fffcd3" strokeWidth="4" fill="none"/>
      </g>
    </g>
  </>;
}
