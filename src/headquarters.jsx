import React from "react";
import {ROOMS,number} from "./living-office.mjs";

// Original low-resolution stand-ins. Replace individual poses here when
// authored directional sheets are available. The reference JPEGs stay intact.
const shirts=["#64a5a2","#80a687","#6288af","#9d3948","#c5a670","#739d8a","#6184a4","#d46e49","#c4ae75","#935679","#89a889","#6597b8"];
const hair=["#593833","#a14e2d","#392725","#292836","#e2b865","#5a382e","#8f553b","#723b27","#352a2b","#392822","#433130","#402d25"];
const skin=["#f7c498","#ffd0ac","#ab6549","#ffd1ae","#f4c39a","#c28462","#f4bd96","#fed3b3","#c98760","#a76647","#ffcca8","#c8845e"];
const ink="#302437";
function Box({x,y,w,h,c,s=ink}){
  return <rect x={x} y={y} width={w} height={h} fill={c} stroke={s} strokeWidth="2"/>;
}
function Plant({x,y}){
  return <g transform={`translate(${x} ${y})`}>
    <path d="M0 0Q-25 -9 -12 -21L-3 -14Q-8 -38 4 -31L8 -16Q27 -25 14 -7Z" fill="#60a579" stroke="#29443d" strokeWidth="3"/>
    <Box x={-10} y={-4} w={21} h={15} c="#b56440"/>
    <Box x={-13} y={-7} w={27} h={6} c="#ea9f61"/>
  </g>;
}
function Table({x,y}){
  return <g transform={`translate(${x} ${y})`}>
    <Box x={-40} y={-46} w={80} h={112} c="#744135"/>
    <Box x={-40} y={-52} w={80} h={111} c="#c78550"/>
    <path d="M-29 -41H29V48H-29Z" fill="none" stroke="#efbb77" strokeWidth="3"/>
    <Box x={-19} y={-27} w={23} h={29} c="#fff6d7"/>
    <path d="M-14 -20h14m-14 6h14m-14 6h9" stroke="#826153" strokeWidth="2"/>
    <circle cx="15" cy="24" r="9" fill="#fff3c5" stroke={ink} strokeWidth="2"/>
    <circle cx="15" cy="24" r="6" fill="#62362a"/>
  </g>;
}
function Car({x,y,i}){
  return <g transform={`translate(${x} ${y})`}>
    <Box x={-31} y={-30} w={62} h={54} c="#352d3c"/>
    <Box x={-27} y={-43} w={54} h={79} c={shirts[i]}/>
    <Box x={-21} y={-24} w={42} h={37} c="#2d445a"/>
    <Box x={-22} y={-13} w={44} h={18} c={shirts[i]}/>
    <path d="M-22 29h11m22 0h11" stroke="#ffe28c" strokeWidth="6"/>
    <text x="0" y="-1" textAnchor="middle" fontSize="12" fontWeight="bold" fill="white">{number(i)}</text>
  </g>;
}
function Decor({room,signals}){
  switch(room){
    case "office":return signals.map((lamp,i)=>{
      const x=10+i%6*72,y=i<6?47:142;
      return <g key={i} transform={`translate(${x} ${y})`}>
        <Box x={0} y={10} w={60} h={26} c="#815645"/>
        <Box x={0} y={8} w={60} h={21} c="#ddb27b"/>
        <Box x={5} y={-4} w={30} h={25} c="#eeddb2"/>
        <Box x={9} y={0} w={22} h={15} c="#23434b"/>
        <path d="M12 5h14m-14 5h8" stroke="#6cf3bf" strokeWidth="2"/>
        <Box x={40} y={0} w={12} h={21} c="#e9d3aa"/>
        <circle cx="46" cy="6" r="4" data-event={lamp?.kind} fill={lamp?({filed:"#ffd665",held:"#ff786e",replied:"#5fffe0",convened:"#dbaaff",reviewed:"#80cfff"})[lamp.kind]:"#675868"} stroke={ink} className={lamp?"hq-glow":""}/>
        {lamp&&<title>{lamp.label}</title>}
      </g>;
    });
    case "conference":return <>
      <Box x={46} y={38} w={128} h={31} c="#f8ebc8"/>
      <path d="M55 59l20 -10 15 8 14 -11m24 4h33m-33 8h19" stroke="#4b7874" fill="none" strokeWidth="3"/>
      <Plant x={22} y={72}/><Plant x={197} y={72}/><Table x={110} y={134}/>
    </>;
    case "break":return <>
      <Box x={20} y={60} w={103} h={43} c="#975336"/>
      <Box x={16} y={56} w={111} h={10} c="#f2d6a5"/>
      <Box x={35} y={34} w={34} h={26} c="#56444a"/>
      <Box x={43} y={44} w={18} h={14} c="#c5ac81"/>
      <path d="M82 44v12h14V44M106 44v12h14V44" fill="#fff6c8" stroke={ink} strokeWidth="2"/>
      <Box x={152} y={38} w={50} h={84} c="#b84642"/>
      <Box x={159} y={47} w={34} h={34} c="#453346"/>
      {[0,1,2].map(n=><path key={n} d={`M163 ${54+n*10}h25`} stroke={["#f6a56c","#bbcc7d","#ffd76d"][n]} strokeWidth="6" strokeDasharray="5 3"/>)}
      <Box x={161} y={94} w={32} h={12} c="#3b2635"/>
      <Box x={15} y={127} w={110} h={54} c="#528889"/>
      <Box x={21} y={151} w={98} h={22} c="#83b2a0"/>
      <path d="M70 128v44" stroke={ink} strokeWidth="2"/>
    </>;
    case "patio":return <>
      <path d="M5 39H215V86H5Z" fill="#80bdb4"/>
      <circle cx="169" cy="57" r="15" fill="#ffe399"/>
      <path d="M4 77L50 49 89 70 124 57 216 80V97H4Z" fill="#527d70"/>
      <path d="M5 88H215M5 96H215" stroke="#603f31" strokeWidth="5"/>
      <Box x={32} y={124} w={130} h={35} c="#ae7343"/>
      <path d="M35 135h124M35 145h124" stroke="#f6c58a" strokeWidth="4"/>
      <Plant x={23} y={103}/><Plant x={194} y={185}/>
    </>;
    case "server":return [0,1,2].map(n=><g key={n} transform={`translate(${14+n*65} 70)`}>
      <Box x={0} y={0} w={57} h={104} c="#253041"/>
      {Array.from({length:7},(_,j)=><g key={j}>
        <Box x={5} y={5+j*14} w={47} h={11} c="#485666"/>
        <path d={`M10 ${10+j*14}h19`} stroke="#1a2430" strokeWidth="4"/>
        <path d={`M35 ${10+j*14}h11`} stroke="#79e8c6" strokeWidth="4" strokeDasharray="3 3"/>
      </g>)}
    </g>);
    case "lunch":return <>
      <Table x={110} y={140}/><Plant x={22} y={84}/>
      {[0,1].map(i=><g key={i}><circle cx={111} cy={112+60*i} r="18" fill="#fff9d5" stroke={ink} strokeWidth="2"/>
        <path d={`M100 ${114+60*i}l10 -12 12 12Z`} fill="#da8e43" stroke="#745535" strokeWidth="2"/></g>)}
    </>;
    case "bath":return <>
      <Box x={66} y={66} w={88} h={133} c="#835944"/>
      <Box x={75} y={74} w={70} h={125} c="#b27b52"/>
      <circle cx="131" cy="154" r="5" fill="#ffe1a4" stroke={ink} strokeWidth="2"/>
      <Plant x={31} y={191}/>
    </>;
    default:return <>
      {room==="garage"&&<><Box x={9} y={38} w={202} h={42} c="#746e71"/>
        <path d="M12 47h196M12 58h196M12 69h196" stroke="#a89d94" strokeWidth="4"/></>}
      <path d="M15 103V208H205V103M110 103V208" stroke="#f5d994" strokeWidth="4" fill="none"/>
      <text x="60" y="166" textAnchor="middle" fill="#e7dac6" fontSize="22">P1</text>
      <text x="160" y="166" textAnchor="middle" fill="#e7dac6" fontSize="22">P2</text>
    </>;
  }
}
export function Figure({p,i,tick,chosen}){
  const [x,y]=p.pos,walking=!!p.path.length;
  if(p.room==="bath"&&!walking)return null;
  if(x<440&&y>=404)
    return <Car x={x} y={y} i={i}/>;
  const foot=walking?Math.sin(tick*1.4)*5:0;
  const sitting=!walking&&["lunch","conference","break","patio"].includes(p.room);
  return <g transform={`translate(${x} ${y})`}>
    <ellipse cy="1" rx="17" ry="5" fill="#261e314f" stroke={chosen?"#ffea85":"none"} strokeWidth="3"/>
    <g transform={`scale(${p.facing} 1) translate(0 ${Math.abs(foot)*-.6+(sitting?5:0)})`} stroke={ink} strokeWidth="2">
      {[-1,1].map(d=><path key={d} d={`M${d*5} -15l${d*foot} ${sitting?9:14}h6`} fill="none" strokeWidth="6"/>)}
      <Box x={-10} y={-31} w={20} h={19} c={shirts[i]}/>
      <path d="M0 -29v12" stroke="#fff4d8" strokeWidth="2"/>
      {[-1,1].map(d=><path key={d} d={`M${d*9} -28l${d*5-foot} 12`} stroke={skin[i]} strokeWidth="5"/>)}
      <Box x={-11} y={-51} w={22} h={21} c={skin[i]}/>
      <path d="M-13 -37V-52H-7V-56H9V-52H13V-45H-6V-37Z" fill={hair[i]}/>
      {[1,3,5,8,10].includes(i)&&<path d="M-10 -48v22" stroke={hair[i]} strokeWidth="6"/>}
      {[0,4,7].includes(i)&&<path d="M-6 -43h7v6h-7Zm9 0h7v6H3Z" fill="none"/>}
      <path d="M-3 -42v4m10 -4v4M0 -34h5"/>
    </g>
    <rect x="-12" y="-9" width="24" height="15" rx="4" fill={chosen?"#ffe693":ink}/>
    <text y="3" textAnchor="middle" fontSize="12" fontWeight="bold" fill={chosen?ink:"white"}>{number(i)}</text>
  </g>;
}
export function Headquarters({state,selected,signals}){
  const occupied=state.people.some(p=>p.room==="bath"&&!p.path.length);
  return <svg viewBox="0 0 1100 552" aria-hidden="true" className="hq-map">
    <defs><pattern id="hq-tile" width="24" height="24" patternUnits="userSpaceOnUse">
      <path d="M0 24V0H24" stroke="#3a253b" opacity=".16" fill="none" strokeWidth="2"/>
    </pattern></defs>
    <rect width="1100" height="552" fill="#976449"/>
    <path d="M0 245H1100M0 306H1100" stroke="#e5ad75" strokeWidth="4"/>
    <path d="M10 276H1090" stroke="#f6cd8e" strokeDasharray="13 12" opacity=".55" strokeWidth="2"/>
    {ROOMS.map((r,n)=><g key={r.id} transform={`translate(${r.x} ${r.y})`}>
      <rect x="3" y="3" width={r.width-6} height="226" rx="6" fill={["#b4a697","#b3957c","#d9b985","#93ac7f","#62606c","#777484","#829398","#c99771","#9fb5ab"][n]} stroke={ink} strokeWidth="6"/>
      <rect width={r.width} height="230" fill="url(#hq-tile)"/>
      <path d={`M${r.width/2-25} ${r.y?3:229}h50`} stroke="#e6be82" strokeWidth="8"/>
      <Decor room={r.id} signals={signals}/>
      {r.id==="bath"&&<g><Box x={79} y={98} w={62} h={28} c={occupied?"#9b3241":"#276050"}/>
        <text x="110" y="116" fontSize="11" textAnchor="middle" fill="white">{occupied?"IN USE":"FREE"}</text></g>}
    </g>)}
    {state.people.map((p,i)=><Figure key={i} {...{p,i,tick:state.tick,chosen:i===selected}}/>)}
  </svg>;
}
