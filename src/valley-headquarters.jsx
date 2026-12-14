import React,{memo} from "react";
import {ROOMS} from "./living-office.mjs";
import {Walker} from "./office-team.jsx";
import {Seated} from "./valley-cast.jsx";
import {Workstation} from "./valley-desk.jsx";
import {Bench,Books,Fixture,Plant,Plate,Roadster,WindowView} from "./valley-props.jsx";

const lamps={filed:"#ffd665",held:"#ff786e",replied:"#5fffe0",convened:"#dbaaff",reviewed:"#80cfff"};

// Leave the bay, number and inbox light at the original slot when its worker walks away.
const Bay=memo(function Bay({i,occupied,selected,event,label}){
  const [x,y]=ROOMS[0].seats[i];
  return <g transform={`translate(${x} ${y})`}>
    <g transform="translate(-34 -66) scale(.39)"><Workstation i={i} backdrop occupied={occupied}/></g>
    <rect x="-34" y="-66" width="69" height="62" rx="2" stroke={selected?"#ffdc72":"#5f4443"} strokeWidth={selected?3:1} fill="none"/>
    <Plate {...{i,selected}} x={0} y={1}/>
    <circle cx="-25" cy="-3" r="4.8" data-event={event} className={event?"hq-glow":undefined} fill={lamps[event]??"#705858"} stroke="#402732" strokeWidth="2"/>
    {event&&<title>{label}</title>}
  </g>;
});
function Table({lunch=false}){
  return <g stroke="#513438" strokeWidth="1.6">
    <rect x="72" y="88" width="76" height="108" rx="13" fill="#724236"/>
    <rect x="69" y="80" width="82" height="105" rx="13" fill="#bd8154"/>
    <rect x="73" y="84" width="74" height="96" rx="11" fill="#d69b62" stroke="#ffe09b"/>
    {[104,159].map((y,j)=><g key={y} transform={`translate(110 ${y}) rotate(${j?8:-10})`}>
      {lunch?<><circle r="17" fill="#ffedca"/>
        <circle r="12" fill="#ffe2a3" stroke="#c49373"/>
        <path d="M-10 6L2-10 9 6Z" fill="#ce7640"/><path d="M-9 4L0 2 6 3" stroke="#719354" strokeWidth="4"/></>:
        <><path d="M-23-12H-2V14H-23Z" fill="#fff4d6"/>
          <path d="M-19-6h14m-14 5h10m-10 5h13m-13 5h8" stroke="#8e755d" strokeWidth="1"/>
          <circle cx="14" r="8" fill="#fdf1d0"/><circle cx="14" r="5" stroke="none" fill="#5d3532"/></>}
    </g>)}
  </g>;
}
function RoomProps({id}){
  switch(id){
    case "office":return <path d="M9 124H431M9 210H431" stroke="#e6bf84" strokeDasharray="5 3"/>;
    case "conference":return <>
      <rect x="45" y="39" width="130" height="36" rx="2" fill="#fff2cb" stroke="#785145" strokeWidth="3"/>
      <path d="M54 65L76 52 95 61 110 47M127 50h39m-39 7h20m-20 7h28" fill="none" stroke="#508487" strokeWidth="2"/>
      <Plant x={26} y={86} size={.8}/><Plant x={195} y={86} size={.8}/>
      <Table/>
    </>;
    case "break":return <>
      <Fixture kind="coffee" x={8} y={36} w={143} h={77}/>
      <Fixture kind="arcade" x={155} y={36} w={57} h={81}/>
      <Bench x={17} y={186} w={108} couch/>
      <Plant x={194} y={190} size={.85}/>
    </>;
    case "patio":return <>
      <WindowView x={8} y={35} w={204} h={74}/>
      <Bench x={24} y={168} w={114}/>
      <Plant x={23} y={114} size={.75}/><Plant x={193} y={213}/>
    </>;
    case "lunch":return <>
      <WindowView x={56} y={37} w={108} h={42}/>
      <Plant x={29} y={92} size={.75}/><Books x={166} y={74}/><Table lunch/>
    </>;
    case "server":return <>
      <path d="M6 52H214M6 57H214" stroke="#6e5352" strokeWidth="3"/>
      {[0,1].map(k=><Fixture key={k} kind="rack" x={14+k*97} y={65} w={95} h={127}/>)}
    </>;
    case "bath":return <>
      <path d="M65 194V45H155V194Z" fill="#9b6245" stroke="#4f3438" strokeWidth="3"/>
      <path d="M72 194V53H148V194Z" fill="#c38a5d" stroke="#764338" strokeWidth="2"/>
      <path d="M78 60H142V182H78Z" stroke="#fad69a" strokeWidth="1.5" fill="none"/>
      <circle cx="133" cy="139" r="5" fill="#ffd98d" stroke="#4e3338" strokeWidth="1.7"/>
      <Plant x={35} y={194}/><Books x={162} y={81}/>
    </>;
    default:return <>
      <rect x="7" y="36" width="206" height="57" fill="#76646a" stroke="#533e40" strokeWidth="2"/>
      {id==="parking"?<WindowView x={9} y={37} w={202} h={54}/>:
        <path d="M11 44h198M11 54h198M11 64h198M11 74h198M11 84h198" strokeWidth="6" stroke="#b5a99c"/>}
      <path d="M16 106V209H204V106M110 106V209" stroke="#f4d390" fill="none" strokeWidth="2.6"/>
      {[60,160].map((x,i)=><text key={x} x={x} y="130" textAnchor="middle" fill="#ffdfa7" fontSize="14" fontFamily="monospace">P {i+1}</text>)}
    </>;
  }
}

const Building=memo(function Building(){
  return <>
    <defs>
      <pattern id="sv-floor" width="88" height="28" patternUnits="userSpaceOnUse">
        <rect width="88" height="28" fill="#af7954"/>
        <path d="M0 1h88M0 15h88" stroke="#ffda95" opacity=".55"/>
        <path d="M0 0h88M0 14h88M30 0v14m45 0v14" fill="none" stroke="#683d39"/>
        <path d="M6 6h16M42 8h39M20 20h36M39 24h28" stroke="#8e553e" opacity=".6"/>
      </pattern>
      <pattern id="sv-runner" width="24" height="24" patternUnits="userSpaceOnUse">
        <rect width="24" height="24" fill="#754046"/>
        <path d="M0 12L12 0 24 12 12 24Z" fill="none" stroke="#995553" strokeWidth="1"/>
        <path d="M9 12l3-3 3 3-3 3Z" fill="#d59163"/>
      </pattern>
      <linearGradient id="sv-panel" x2="0" y2="1">
        <stop stopColor="#fbe8bc"/><stop offset="1" stopColor="#c6a483"/>
      </linearGradient>
    </defs>
    <rect width="1100" height="552" fill="url(#sv-floor)"/>
    <rect y="248" width="1100" height="53" fill="#5b3338" stroke="#543439" strokeWidth="2"/>
    <rect y="254" width="1100" height="41" fill="url(#sv-runner)" stroke="#f3c381" strokeWidth="2"/>
    {[110,330,550,770,990].map(x=><g key={x} transform={`translate(${x} 274)`}>
      <path d="M-35 0L0-18 35 0 0 18Z" fill="#51323b" stroke="#d79b64" strokeWidth="1.6"/>
      <text y="7" textAnchor="middle" fontFamily="Georgia,serif" fontSize="21" fill="#ffd89b">Φ</text>
    </g>)}
    {ROOMS.map(({x,y,width,id})=><g key={id} transform={`translate(${x} ${y})`}>
      <rect x="3" y="3" width={width-6} height="226" rx="6" fill={["garage","parking","server"].includes(id)?"#635b61":"url(#sv-floor)"} stroke="#52333a" strokeWidth="6"/>
      <path d={`M6 33H${width-6}V108H6Z`} fill="url(#sv-panel)"/>
      <path d={`M6 106H${width-6}M6 36H${width-6}`} stroke="#75503d" strokeWidth="4"/>
      <path d={`M6 110H${width-6}M6 39H${width-6}`} stroke="#f9cf91" strokeWidth="2"/>
      <path d={`M${width/2-24} ${y?3:229}h48`} stroke="#efba7a" strokeWidth="7"/>
      <RoomProps id={id}/>
    </g>)}
  </>;
});

function Visitor({p,i,selected,tick}){
  const [x,y]=p.pos,walking=p.path.length>0;
  if(x<440&&y>=404)return <Roadster {...{x,y,i,selected}}/>;
  const table=p.room==="conference"||p.room==="lunch";
  const bench=(p.room==="break"||p.room==="patio")&&p.seat<2;
  const sitting=!walking&&(table||bench);
  const stride=walking?Math.sin(tick*1.2):0;
  return <g transform={`translate(${x} ${y})`}>
    {sitting?<g transform={`scale(${p.seat%2? .42:-.42} .42) translate(-133 -150)`}>
      <Seated {...{i,bench}} action={p.room==="break"||p.room==="lunch"?"coffee":"read"}/>
    </g>:<g data-walker={i+1}>
      <ellipse rx="13" ry="4" fill="#392031" opacity=".35"/>
      <g transform={`translate(0 ${-Math.abs(stride)*2}) scale(${p.facing*.46} .46)`}>
        <Walker index={i} stride={stride}/>
      </g>
    </g>}
    <Plate {...{i,selected}} x={0} y={5}/>
  </g>;
}

export function ValleyHeadquarters({state,selected,signals,sceneId}){
  const occupied=state.people.some(p=>p.room==="bath"&&!p.path.length);
  return <svg viewBox="0 0 1100 552" aria-hidden="true" className="hq-map sv-map">
    <g id={sceneId}>
      <Building/>
      {state.people.map((p,i)=><Bay key={i} i={i} occupied={p.room==="office"&&!p.path.length}
        selected={i===selected} event={signals[i]?.kind} label={signals[i]?.label}/>)}
      <rect x="956" y="402" width="68" height="26" rx="4" fill={occupied?"#963b39":"#235850"} stroke="#ffe39b"/>
      <text x="990" y="419" fontSize="12" textAnchor="middle" fill="white" fontWeight="bold">{occupied?"IN USE":"FREE"}</text>
      {state.people.map((p,i)=>({p,i})).filter(({p})=>p.path.length||!["office","bath"].includes(p.room))
        .sort((a,b)=>a.p.pos[1]-b.p.pos[1]).map(({p,i})=>
          <Visitor key={i} p={p} i={i} selected={i===selected} tick={state.tick}/>)}
    </g>
  </svg>;
}

// A live magnifier for the selected slot. The private room shows only the door.
export function CloseUp({p,sceneId}){
  const [x,y]=p.pos;
  const box=p.room==="bath"&&!p.path.length?"880 353 220 110":
    x<440&&y>=404?[x-90,y-45,180,90].join(" "):[x-89,y-79,178,89].join(" ");
  return <svg className="sv-close" aria-hidden="true" viewBox={box} preserveAspectRatio="xMidYMid slice">
    <use href={"#"+sceneId}/>
  </svg>;
}
