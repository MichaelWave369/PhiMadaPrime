import React,{useId} from "react";
import {Seated,rhythm} from "./valley-cast.jsx";
import {Workstation} from "./valley-desk.jsx";
import {Bay,CoastRoad,daylight} from "./valley-drive.jsx";
import {ServiceBay,TableForOne,Terrace} from "./valley-rooms.jsx";
import {Bench,Books,Fixture,Plant} from "./valley-props.jsx";
import {Meter} from "./valley-screens.jsx";
import {Walker} from "./office-team.jsx";
import {hobbies} from "./neighborhood.mjs";

function Lamp({x,lit}){
  const id=useId();
  return <g transform={`translate(${x} 139)`} stroke="#492f38" strokeWidth="1.3">
    <defs>
      <radialGradient id={id}>
        <stop stopColor="#fff3a6" stopOpacity=".62"/>
        <stop offset="1" stopColor="#ffb445" stopOpacity="0"/>
      </radialGradient>
    </defs>
    {lit&&<ellipse cy="-80" rx="59" ry="104" fill={`url(#${id})`} stroke="none"/>}
    <path d="M-11 0L-9-4H-2V-90H2V-4H9L11 0Z" fill="#ab7951"/>
    <path d="M-23-76L-13-104H13L23-76Z" fill={lit?"#ffda87":"#99705b"}/>
    <path d="M-15-76L-10-103M-6-76L-4-103M6-76L4-103M15-76L10-103" stroke="#bd8244"/>
    <ellipse cy="-76" rx="23" ry="3" fill={lit?"#fff9d7":"#724854"}/>
    <path d="M8-73V-53" strokeWidth=".9"/><circle cx="8" cy="-52" r="2" fill="#ffe59d"/>
    {lit&&<path d="M-19-74L-43-7H44L20-74Z" stroke="none" fill="#ffdf80" opacity=".13"/>}
  </g>;
}

function Interior({light,rest,home,garden,film}){
  const night=light==="night",walls=night?"#523447":light==="day"?"#e0be91":"#c2836a";
  const id=useId();
  return <>
    <defs>
      <pattern id={id} width="72" height="14" patternUnits="userSpaceOnUse">
        <rect width="72" height="14" fill={night?"#783f42":"#bb744a"}/>
        <path d="M0 0H72M0 7H72M15 0V7M44 7V14" stroke="#482334" opacity=".75"/>
        <path d="M0 1H72M0 8H72M8 4H28M53 12H68" stroke="#ffc877" opacity=".36"/>
      </pattern>
    </defs>
    <rect width="360" height="180" fill={`url(#${id})`}/>
    <rect width="360" height="124" fill={walls}/>
    <path d="M0 0H360V5H0ZM0 98H360V126H0Z" fill="#794544" stroke="#5a3037"/>
    <path d="M0 99H360M0 122H360" stroke="#eca96b" strokeWidth="2"/>
    <path d="M0 111H360" stroke="#ad6954" strokeWidth="20" strokeDasharray="1 9"/>
    <g transform={film?"translate(96 0)":"translate(0 0)"}>
      <rect x="64" y="10" width="230" height="84" fill="#713e3c" stroke="#452735" strokeWidth="2"/>
      <Bay x={69} y={14} width={220} height={75} light={light}/>
      <path d="M69 53L110 14H128L69 73ZM132 14H140L69 86V80Z" fill="#ffefdd" opacity=".15"/>
      <path d="M141 13V91M216 13V91" stroke="#4b3039" strokeWidth="5"/>
      <path d="M142 13V91M217 13V91" stroke="#d3885d" strokeWidth="1.6"/>
      <path d="M60 89H298V95H60Z" fill="#c7895a" stroke="#593539" strokeWidth="1.6"/>
      {home&&<g fill={night?"#764353":"#31575a"} stroke="#412a37" strokeWidth="1.4">
        <path d="M53 8H103Q98 41 72 65L83 101Q68 107 47 101Z M304 8H255Q261 41 284 65L272 101Q288 107 310 101Z"/>
        <path d="M64 10L61 57M83 10L65 62M292 10L296 57M273 10L293 62" stroke="#ffdda5" strokeWidth="1.7" opacity=".3"/>
        <path d="M51 64H75M282 64H306" stroke="#e4ad64" strokeWidth="5"/>
      </g>}
    </g>
    <ellipse cx={film?258:179} cy="153" rx="132" ry="20" fill={night?"#422f46":"#804344"} stroke="#492636" strokeWidth="1.6"/>
    <ellipse cx={film?258:179} cy="153" rx="122" ry="17" fill="none" stroke="#e7ad69" strokeWidth="2" strokeDasharray="7 3"/>
    <ellipse cx={film?258:179} cy="153" rx="111" ry="13" fill="none" stroke="#b0755b"/>
    {!film&&<Lamp x={325} lit={night&&!rest}/>}
    <Plant x={film?179:293} y={141} size={garden?1.74:1.07}/>
    {!film&&<Plant x={348} y={163} size={1.23}/>}
  </>;
}

function Speaker({x}){
  return <g transform={`translate(${x} 47)`}>
    <rect width="38" height="64" rx="3" fill="#7d4840"/>
    <rect x="5" y="3" width="29" height="56" rx="2" fill="#322933"/>
    {[15,39].map(y=><g key={y} transform={`translate(19 ${y})`}>
      <circle r={y===15?7:12} fill="#d8a36b" stroke="#170f1f"/>
      <circle r={y===15?5:9} className="sv-cone" fill="#535068" stroke="#987276"/>
      <circle r="3.1" fill="#2e293b"/>
    </g>)}
  </g>;
}
function Vinyl({x,y}){
  return <g transform={`translate(${x} ${y}) scale(1 .49)`}>
    <circle r="25" fill="#27212d"/>
    <circle r="21" fill="none" stroke="#615161"/>
    <circle r="17" fill="none" stroke="#4b404c"/>
    <g className="sv-vinyl">
      <circle r="9" fill="#df6b4e"/>
      <path d="M-23-6L-19-14-9-3Z M23 6L19 14 9 3Z" fill="#d5c5c1" opacity=".57" stroke="none"/>
      <path d="M-4-5h8M-4 5h6" stroke="#ffe698" strokeWidth="2.1"/>
    </g>
    <circle r="2" fill="#ffe5a3" stroke="none"/>
  </g>;
}

function Mixer(){
  return <g stroke="#342030" strokeWidth="1.6" strokeLinejoin="round">
    <path d="M-33 70H116V132H-33Z" fill="#683d39"/>
    <path d="M-30 89H57V125H-30Z" fill="#492d39"/>
    {Array.from({length:14},(_,k)=><path key={k} d={`M${-26+k*5} 123l${k%5?0:5}-29`} stroke={["#ffb765","#669c96","#cf7861","#ead0af"][k%4]} strokeWidth="3.6"/>)}
    <path d="M61 93H109V124H61Z" fill="#262331"/>
    <g transform="translate(68 97)"><Meter color="#83e2bc"/></g>
    <path d="M-36 78L-25 52H104L119 78V89H-36Z" fill="#afa298"/>
    <path d="M-35 78H119V88H-35Z" fill="#514555"/>
    <Vinyl x={-1} y={65}/><Vinyl x={71} y={65}/>
    <path d="M29 54V76H45V54ZM94 55H101V75H94Z" fill="#403743"/>
    <path d="M15 57H8L1 64M88 56H80L74 66" fill="none" stroke="#e2c7a8" strokeWidth="2.6"/>
    <path d="M32 56V73m4-17v17m5-17v17" stroke="#83dab8" strokeWidth="1.6"/>
    <path d="M-29 82h15M41 82h12" stroke="#ffc372" strokeDasharray="2 2" strokeWidth="3"/>
    <path d="M91 78h16" strokeWidth="2.6"/>
    <rect x="95" y="74" width="6" height="6" fill="#f0d5a0"/>
  </g>;
}

function Planter(){
  return <g stroke="#553039" strokeWidth="1.4">
    <path d="M-23 78H65V87H-23ZM-19 87V133H-13V87ZM55 87V133H61V87Z" fill="#915445"/>
    <Plant x={-5} y={78} size={1.15}/>
    <Plant x={33} y={78} size={.74}/>
    <path d="M22 78H49L53 62H17Z" fill="#d5784c"/>
    <path d="M18 66H51" stroke="#ffc57e" strokeWidth="2.4"/>
    {[[18,47],[30,37],[42,50]].map(([x,y])=><g key={x} transform={`translate(${x} ${y})`}>
      <path d={`M0 0L${33-x} ${62-y}`} stroke="#416640" strokeWidth="2"/>
      <path d="M0-3C4-11 10-6 6-1C13 1 6 8 3 5C0 13-6 6-4 3C-12 5-12-4-5-3C-8-9-1-10 0-3" fill="#ef9155"/>
      <circle r="3" fill="#ffe98a"/>
    </g>)}
    <path className="sv-drop" d="M49 51l-6 10M51 51l-3 9M47 51l-8 10" fill="none" stroke="#b6f7ff" strokeWidth="2" strokeDasharray="2 2.66"/>
  </g>;
}


function Shelf({hobby,home,room}){
  return <g stroke="#492b34" strokeWidth="1.5">
    {room==="break"?<Fixture kind="coffee" x={-1} y={62} w={115} h={76}/>:<>
      <rect x="10" y="104" width="59" height="38" rx="2" fill="#895041"/>
      <path d="M14 109H65V137H14Z" fill="#a36c4e"/>
      <path d="M39 110V137M7 104H73" strokeWidth="3"/>
      <path d="M31 119V125M47 119V125" stroke="#efb577" strokeWidth="3"/>
      {home&&hobby===0?<g transform="translate(4 1) scale(.92)"><Speaker x={17}/></g>:
        home&&hobby===2?<><Plant x={37} y={104} size={1.6}/><Plant x={71} y={144}/></>:<>
          <Books x={16} y={101}/><Books x={16} y={69}/>
          <rect x="25" y="13" width="25" height="19" fill="#4c6f75"/>
          <circle cx="41" cy="20" r="4" fill="#ffdda2" stroke="none"/>
          <path d="M26 30L33 21 39 26 45 23 49 30Z" fill="#a9bd82" stroke="none"/>
        </>}
    </>}
  </g>;
}

// Reused in the map's selected-worker panel, the neighborhood and Director cuts.
// The frame never reads a profile, task, system clock or model.
export function Studio({i,room="home",minute=720,hobby=0,rest=false,film=false,bench=true}){
  const light=daylight(minute),home=room==="home",garden=home&&hobby===2;
  const action=home?["spin","read","water"][hobby]:room==="break"||room==="lunch"?"coffee":
    room==="conference"||room==="patio"?"read":"rest";
  const service=["parking","garage","server"].includes(room);
  const table=room==="conference"||room==="lunch";
  const x=film?182:100;
  return <svg viewBox="0 0 360 180" className="sv-scene" aria-hidden="true"
    data-room={room} data-light={light} data-hobby={home?hobbies[hobby]:undefined}
    data-rest={rest} style={rhythm(i)} overflow="hidden">
    {room==="road"?<CoastRoad {...{i,light,film}}/>:service?<ServiceBay {...{room,i,light}}/>:<>
      {room==="patio"?<Terrace light={light}/>:<>
        <Interior {...{light,home,rest,garden,film}}/>
        <Shelf {...{home,hobby,room}}/>
      </>}
      <g transform={`translate(${x} 15)`}>
        {room==="office"?<Workstation i={i}/>:!bench?
          <g transform="translate(110 149) scale(.9)"><Walker index={i}/></g>:<>
          {home&&hobby===0?<Mixer/>:garden?<Planter/>:table?<TableForOne lunch={room==="lunch"}/>:
            <g transform="translate(0 -64) scale(1 1.43)">
              <Bench x={26} y={146} w={146} couch={home||room==="break"}/>
            </g>}
          {!rest&&<Seated {...{i,action}} bench={!table&&!garden&&action!=="spin"}/>}
        </>}
      </g>
      {rest&&<rect width="360" height="180" fill="#100d2f" opacity=".42"/>}
    </>}
  </svg>;
}
