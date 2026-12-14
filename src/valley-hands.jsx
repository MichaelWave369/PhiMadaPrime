import React from "react";

// These props live in the same 176 × 156 coordinate space as the seated rig.
// Only the forearm turns. The elbow is the origin for the reach and the wrist
// compensates for the angle of the mug so the drink stays level on the way up.
export function Steam({x,y}){
  return <g transform={`translate(${x} ${y})`} stroke="#ffefd6" strokeLinecap="round" fill="none" strokeWidth="1.3">
    <path className="sv-steam" d="M-3-2q4-4 1-7t1-6"/>
    <path className="sv-steam" d="M3-3q-3-3 0-6t0-5"/>
  </g>;
}

function Coffee({skin}){
  return <g className="sv-cup">
    <path d="M-4-5Q9-9 6 1Q5 6-3 5" fill="#f6d88c"/>
    <path d="M-21-10H-3L-4 5Q-10 10-20 5Z" fill="#f5d398"/>
    <path d="M-17-8l1 11" stroke="#fff4d4" strokeWidth="2"/>
    <ellipse cx="-12" cy="-10" rx="9" ry="2.7" fill="#693a32" stroke="#ffebc4"/>
    <path d="M-8-4h-4l-1 4h5" stroke="#895550" fill="none"/>
    <Steam x={-12} y={-12}/>
    <path d="M7-4Q2-7-4-5Q-7-3-3-2Q-6 0-3 2Q-4 5 2 4L8 3" fill={skin} strokeWidth="1.15"/>
    <path d="M-3-2h4m-4 4h4" strokeWidth=".8"/>
  </g>;
}

function Book({skin}){
  return <g className="sv-book">
    <path d="M-25-23Q-16-27-6-19Q0-25 12-23L10-1Q1-3-5 3Q-13-3-22 0Z" fill="#fce7b7"/>
    <path d="M-24-18L-6-14 11-18 10 1-5 6-22 2Z" fill="#497980"/>
    <path d="M-5-14V5M-20-13l10 2M-20-10l8 2M-1-10l8-2" stroke="#f5d48e" strokeWidth="1.25"/>
    <path className="sv-page" d="M-6-15L-6-19Q-1-29 9-28L9-19Z" fill="#fff1d1" strokeWidth=".8"/>
    <path d="M7-3Q4-7 1-6L-2-4Q-5-1-1 0Q-2 4 7 4" fill={skin}/>
  </g>;
}

function WateringCan({skin}){
  return <g className="sv-can">
    <path d="M-20-9Q-20-22-7-13L2-6Q4-1-6 6" fill="none" strokeWidth="5"/>
    <path d="M-20-9Q-20-22-7-13L2-6Q4-1-6 6" fill="none" stroke="#77b6b3" strokeWidth="2.2"/>
    <path d="M-27 8L-50-21L-48-25L-24-2Z" fill="#63a9a4"/>
    <path d="M-53-22L-50-28L-46-23L-48-19Z" fill="#e8bf77"/>
    <path d="M-30-10H-6L-8 9Q-19 13-30 9Z" fill="#428381"/>
    <ellipse cx="-18" cy="-10" rx="12" ry="3" fill="#94c6b8"/>
    <path d="M-26-6V6m5-5h10" stroke="#a3ddd0" strokeWidth="1.6"/>
    <path d="M7-4Q-4-9-4-3Q-6 3 6 4" fill={skin}/>
  </g>;
}

export function Holding({action,skin,sleeve}){
  return <g className={`sv-hold sv-hold-${action}`}>
    <g transform="translate(145 81)">
      <path d="M1-6Q-16-9-37-6V5Q-16 10 1 6Q9 1 3-5" fill={sleeve}/>
      <path d="M-32-4l23 1" strokeWidth="1.5" stroke="#ffe6ba" opacity=".43"/>
      <path d="M-33-6V6H-40V-6Z" fill={sleeve}/>
      <path d="M-40-4H-46V3L-40 4" fill={skin}/>
      <g transform="translate(-46 0)">
        {action==="coffee"?<Coffee skin={skin}/>:action==="read"?<Book skin={skin}/>:<WateringCan skin={skin}/>}
      </g>
    </g>
  </g>;
}
