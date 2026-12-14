import React from "react";

// Ground at y=0, facing right. The diagonal paws share a contact phase.
// The route reverses at a standstill, keeping both feet on the floor.
function Pup(){
  return <g stroke="#3b2631" strokeWidth="1.6" strokeLinejoin="round" strokeLinecap="round" fill="#c77a38">
    <ellipse cx="1" cy="0" rx="29" ry="3" fill="#221229" opacity=".3" stroke="none"/>
    <g className="sv-trot">
      <path className="sv-tail" d="M-17-18Q-33-19-28-32Q-22-24-13-24Z"/>
      {[-14,11].map((x,k)=><g key={x} transform={`translate(${x} -13)`}>
        <path className={k?"sv-paw-a":"sv-paw-b"} d="M-2-1L-1 11 6 12Q9 7 5 7L4-3Z" fill="#975336"/>
      </g>)}
      <path d="M-16-25Q-23-21-20-13Q-17-5-4-9L12-8Q23-8 19-24L8-27Z"/>
      <path d="M-12-12Q0-8 12-15L15-25 19-20Q22-7 11-9L-10-10Z" fill="#fff1cb" stroke="none"/>
      {[-15,11].map((x,k)=><g key={x} transform={`translate(${x} -13)`}>
        <path className={k?"sv-paw-b":"sv-paw-a"} d="M-4-3L-3 12H5Q7 8 2 7L3-1" fill="#ffe4b5"/>
      </g>)}
      <path d="M8-25L18-21" stroke="#34756e" strokeWidth="4"/>
      <circle cx="17" cy="-19" r="2.1" fill="#ffdf77" strokeWidth="1"/>
      <path d="M9-27L5-40Q6-43 14-36L21-37 26-43 28-32 29-27Q38-26 30-21Q25-15 14-20Z"/>
      <path d="M9-37L14-33 11-31Z" fill="#f3ab91" stroke="none"/>
      <path d="M15-35L19-36Q18-27 24-27H32Q34-23 28-21Q19-17 13-22L19-27Z" stroke="none" fill="#fff2d2"/>
      <circle cx="23" cy="-30" r="1.5" fill="#3b2631"/>
      <path d="M29-27H34L32-24Z" fill="#362331"/>
      <path d="M24-23Q28-21 30-24" strokeWidth="1" fill="none"/>
    </g>
  </g>;
}

export function DogWalk({street=false}){
  return <g transform={street?"translate(96 260) scale(.43)":"translate(76 839)"}>
    <g className={street?"sv-sidewalk":"sv-patrol"}>
      <g className="sv-turnaround"><Pup/></g>
    </g>
  </g>;
}

export function WindowCat({x,y,size=1}){
  return <g transform={`translate(${x} ${y}) scale(${size})`} stroke="#322132" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.8">
    <ellipse rx="32" ry="4" fill="#2a1529" opacity=".32" stroke="none"/>
    <g className="sv-cat-tail">
      <path d="M13-4Q32 1 34-13T46-18" fill="none" strokeWidth="8"/>
      <path d="M41-21Q45-23 46-18" fill="none" strokeWidth="5" stroke="#ffe5be"/>
    </g>
    <path d="M-17-25Q-20-15-17-3Q-9 2 18-1Q25-11 14-19L2-29Z" fill="#443645"/>
    <path d="M-15-24Q-19-8-11-3H-2L0-21Z" fill="#fbe6c6" stroke="none"/>
    <path d="M12-4Q7-4 6-1H16Q18-5 12-4M-16-6Q-22-4-21 0H-5L-7-6" fill="#ffe9c4"/>
    <path d="M-23-40L-15-34L-6-35 2-43 3-29Q6-20-7-18Q-21-16-24-25Z" fill="#443645"/>
    <path d="M-20-35L-16-32H-20ZM-4-32L0-37V-32Z" fill="#eaa888" stroke="none"/>
    <path d="M-14-30L-17-22Q-16-17-10-19L-8-23Z" fill="#fff1ce" stroke="none"/>
    <path className="sv-cat-eyes" d="M-20-28H-17M-10-28H-6" stroke="#ffc658" strokeWidth="3.4"/>
    <path d="M-14-23h1M-20-24L-30-26M-21-22L-29-21M-6-24L3-26M-5-22H4" strokeWidth="1"/>
  </g>;
}
