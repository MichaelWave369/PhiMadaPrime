import React,{useId} from "react";
import {sprites} from "./office-silhouettes.mjs";
import first from "./assets/office/team-1.jpg";
import second from "./assets/office/team-2.jpg";
import third from "./assets/office/team-3.jpg";
import fourth from "./assets/office/team-4.jpg";

// The original 1024px character sheets stay intact. Each SVG viewport and
// silhouette is in sheet coordinates, in the artist's left-to-right order.
const sheets=[first,second,third,fourth];

// Stage pieces share the exact same source pixels and silhouette as the card.
// Optional cuts are local to this instance (the same worker may appear twice).
export function SheetPiece({index,cut}){
  const id=useId();
  return <g clipPath={"url(#"+id+")"}>
    <defs>
      <clipPath id={id}><path clipRule="evenodd" d={sprites[index][1]}/></clipPath>
      {cut&&<clipPath id={id+"-cut"}><path d={cut}/></clipPath>}
    </defs>
    <image href={sheets[Math.floor(index/3)]} width="1024" height="1024"
      clipPath={cut?"url(#"+id+"-cut)":undefined}/>
  </g>;
}

export function AgentFigure({index,children,style}){
  return <svg className="agent-figure" viewBox={sprites[index][0]} aria-hidden="true" focusable="false">
    <g className={children?"sv-upright":undefined} style={style}>
      <SheetPiece index={index}/>{children}
    </g>
  </svg>;
}

// Swing each leg from its own pivot. Long skirts split below the hem.
export function Walker({index,stride=0}){
  const [x,y,w,h]=sprites[index][0].split(" ").map(Number);
  const [split,joint]=[[210,640],[497,761],[807,625],[209,642],[510,655],[815,674],
    [216,649],[505,671],[788,671],[209,650],[504,715],[799,653]][index];
  return <g transform={`scale(${160/h}) translate(${-x-w/2} ${-y-h})`}>
    {[-1,1].map(side=><g key={side} transform={`rotate(${side*stride*14} ${split+side*46} ${joint})`}>
      <SheetPiece index={index} cut={`M${split} ${joint-12}h${side*230}V980H${split}Z`}/>
    </g>)}
    <SheetPiece index={index} cut={`M0 0H1024V${joint+4}H0Z`}/>
  </g>;
}
