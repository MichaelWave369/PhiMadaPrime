import React from "react";
import {Walker} from "./office-team.jsx";
import {ids,point,publicPlaces,colors} from "./neighborhood.mjs";
import {pub} from "./pub.mjs";
import {trafficLayout} from "./valley-traffic.mjs";
import {DogWalk,WindowCat} from "./valley-animals.jsx";
import {Roadster} from "./valley-props.jsx";

function Tree({x,y,size=1,pine=false}){
  return <g transform={`translate(${x} ${y}) scale(${size})`} stroke="#3f3840" strokeWidth="1.6" strokeLinejoin="round">
    <ellipse cy="1" rx="16" ry="4" fill="#384540" opacity=".45" stroke="none"/>
    <path d="M-4 0L-2-28H2L4 0Z" fill="#966343"/>
    <g className="sv-canopy" style={{"--wind":((x+y)%9)*.47+"s"}}>
    {pine?<><path d="M0-71L-14-39H-9L-19-20H-13L-21-9H21L13-20H19L9-39H14Z" fill="#357162"/>
      <path d="M0-65L-10-41H-1L-15-22H-3L-16-12H-7L6-26H-4L6-43H0Z" fill="#70a275" stroke="none"/></>:
      <><path d="M-2-51C-8-56-22-49-19-39Q-29-33-22-23Q-22-13-11-15Q0-5 10-15C23-12 28-25 21-34Q21-46 11-45Q8-54-2-51" fill="#4b8053"/>
        <path d="M-19-27Q-24-34-15-37Q-18-49-5-48Q5-53 10-44L2-41Q0-32-9-34Q-10-27-19-27" stroke="none" fill="#a1bd62"/>
        <path d="M0-7V-28M0-15L12-26M0-20L-9-29" fill="none" stroke="#503634" strokeWidth="2"/></>}
    </g>
  </g>;
}

function Cottage({roof,hobby,night,i,home}){
  const gable=i%3!==1;
  return <g stroke="#4c3940" strokeWidth="1.6" strokeLinejoin="round">
    <ellipse rx="61" ry="10" cy="4" fill="#303c3a" stroke="none" opacity=".3"/>
    <path d="M-44-54H43V-1H-44Z" fill={["#edc899","#e6b58d","#f7dbab"][i%3]}/>
    <path d="M-43-37H42M-43-31H42M-43-25H42M-43-19H42M-43-13H42M-43-7H42" stroke="#b38664" strokeWidth="1"/>
    <path d="M-45-1H44V4H-45Z" fill="#ab785d"/>
    {home&&<path className="sv-smoke" style={{"--wind":-i*.65+"s"}} d="M27-86q-5-6 2-9t4-6" stroke="#fff2d8" strokeWidth="4" strokeLinecap="round" fill="none"/>}
    <path d="M23-65V-83H34V-64M21-80V-86H36V-80Z" fill="#ab6250"/>
    <path d="M-53-42L-37-76H36L53-42Z" fill={colors[roof]}/>
    <path d="M-37-70H38M-40-63H41M-44-56H44M-48-49H48" stroke="#543540" opacity=".38"/>
    <path d="M-53-42H53V-38H-53Z" fill="#f8ddad"/>
    <path d={gable?"M-27-39L0-71 27-39V-33H-27Z":"M-22-38V-63H22V-38Z"} fill="#ffe1ae"/>
    {gable&&<path d="M-32-39L0-76 32-39H26L0-67-26-39Z" fill={colors[roof]}/>}
    <text y="-43" textAnchor="middle" fill="#603743" stroke="none" fontSize="18" fontWeight="bold">{["♫","▤","✿"][hobby]}</text>
    <path d="M-12 0V-30H11V0Z" fill="#724944"/>
    <path d="M-8-25H7V-15H-8Z" fill={night?"#ffcf72":"#82aca4"}/>
    <circle cx="-6" cy="-9" r="1.6" stroke="none" fill="#ffd780"/>
    {[-29,28].map(x=><g key={x} transform={`translate(${x} -29)`}>
      <path d="M-10 0H10V19H-10Z" fill={night?"#ffe892":"#70969f"}/>
      <path d="M-10 8H10M0 0V19" stroke="#644340" strokeWidth="1.4"/>
      <path d="M-12 19H12V22H-12Z" fill="#ffeecc"/>
      {night&&<circle cy="9" r="17" fill="#ffd886" opacity=".18" stroke="none"/>}
    </g>)}
    <path d="M-17 0H16V6H-17ZM-20 6H19V10H-20Z" fill="#dbc0a7"/>
    <Tree x={-54} y={3} size={.88} pine={i%2===0}/>
    <Tree x={54} y={-8} size={.72} pine={i%2!==0}/>
    <path d="M-52 5Q-56-8-45-8Q-36-19-27-7Q-17-9-18 5Z" fill="#51815d"/>
    <path d="M-47-2h4m5-4h4m7 3h4" stroke="#ffd478" strokeWidth="3"/>
    {home&&<g transform="translate(30 12) scale(.45)" stroke="none" data-home={i+1}>
      <ellipse rx="24" ry="5" fill="#3e252b" opacity=".33"/>
      <Walker index={i}/>
    </g>}
  </g>;
}

function Storefront({stop,night}){
  if(stop==="Park")return <g>
    <Tree x={-47} y={-2} size={.88}/><Tree x={40} y={2} size={.86} pine/>
    <path d="M-29-23H20V-6H-29Z" fill="#b97b53"/>
    <path d="M-26-8v10m43-10v10M-28-13H20M-29-18H20" stroke="#66443e" strokeWidth="3"/>
  </g>;
  const office=stop==="Office",awning=["#437c77","#cd8058",null,"#855786","#874046"][publicPlaces.indexOf(stop)];
  return <g>
    <path d="M-50-42H50V1H-50Z" fill={office?"#9d8374":"#efc58e"}/>
    {office&&<path d="M-53-48H53V-37H-53Z" fill="#4a4655"/>}
    <path d="M-10-21H10V1H-10Z" fill="#6a493e"/>
    {[-40,15].map(x=><g key={x} transform={`translate(${x} -21)`}>
      <rect width="25" height="17" fill={night?"#f6b56c":"#83adae"}/>
      <path d="M8 0V17M17 0V17M0 8H25" strokeWidth="1.3"/>
    </g>)}
    <path d="M-51-44H51L56-26H-56Z" fill={awning}/>
    <path d="M-54-27H54" stroke="#ffe0b0" strokeWidth="4" strokeDasharray={office?undefined:"7 6"}/>
    <text y="-30" fontFamily="Georgia,serif" fontWeight="bold" textAnchor="middle" fontSize="14" fill="#fff0be" stroke="none" letterSpacing="2">
      {office?"Φ 95":stop===pub?"STACK":stop==="Patio"?"CAFÉ":"ARCADE"}
    </text>
  </g>;
}

export function Street({homes,people,night,index}){
  const selected=people[index];
  return <svg viewBox="0 0 960 440" aria-hidden="true" className="sv-street">
    <defs>
      <pattern id="sv-lots" width="160" height="440" patternUnits="userSpaceOnUse">
        <rect width="160" height="440" fill={night?"#495a62":"#92ac74"}/>
        <path d="M6 27H154V110H6ZM6 327H154V425H6Z" fill={night?"#4b655e":"#abc27e"} stroke="#789964"/>
        <path d="M80 97V198M80 239V370" stroke="#d1be99" strokeWidth="19"/>
        <path d="M80 118V189M80 250V350" stroke="#a59375" strokeWidth="18" strokeDasharray="1.5 11"/>
        <path d="M0 135H160M0 274H160" stroke="#699162" strokeWidth="4" strokeDasharray="2 16"/>
        <path d="M1 0H159V12H1ZM1 428H159V440H1Z" fill="#497557"/>
        <path d="M1 5H159M1 434H159" stroke="#719858" strokeWidth="5" strokeDasharray="9 3"/>
      </pattern>
    </defs>
    <rect width="960" height="440" fill="url(#sv-lots)"/>
    <path d="M0 220H960" stroke="#cbb69a" strokeWidth="75"/>
    <path d="M0 220H960" stroke="#624e51" strokeWidth="60"/>
    <path d="M0 220H960" stroke="#464455" strokeWidth="54"/>
    <path d="M0 220H960" stroke="#f4c783" strokeDasharray="16 13" strokeWidth="2.5"/>
    {homes.map((h,i)=>{
      const [x,y]=point(h.id),p=people[i];
      return <g key={h.id} transform={`translate(${x} ${y+(i<6?1:80)})`}>
        <Cottage {...h} i={i} night={night} home={!p.moving&&p.to===h.id&&p.activity!=="Rest"}/>
      </g>;
    })}
    {publicPlaces.map(stop=><g key={stop} transform={`translate(${point(stop)[0]} 309)`} stroke="#4a3339" strokeWidth="1.6" strokeLinejoin="round">
      <Storefront {...{stop,night}}/>
    </g>)}
    {ids.slice(0,6).map((id,i)=><g key={id} transform={`translate(${i*160+47} 190)`}>
      <path d="M0 0v-40h16" fill="none" stroke="#473943" strokeWidth="3"/>
      <path d="M10-41H22L19-32H13Z" stroke="#604147" fill="#ffdf86" strokeWidth="1.6"/>
      {night&&<circle cx="16" cy="-36" r="17" fill="#ffd670" opacity=".3"/>}
    </g>)}
    <DogWalk street/>
    <WindowCat x={point("Park")[0]+30} y={304} size={.55}/>
    {selected.moving&&<polyline points={selected.path.map(([x,y])=>[x,y===340?290:y]).join(" ")} fill="none" stroke="#ffe480" strokeWidth="4"/>}
  </svg>;
}

export function Traffic({people,index}){
  return <svg className="traffic" viewBox="0 0 960 440" aria-hidden="true">
    {trafficLayout(people).map(({x,y,i})=>
      <Roadster key={people[i].id} {...{x,y,i}} selected={index===i} scale={.53}/>)}
  </svg>;
}
