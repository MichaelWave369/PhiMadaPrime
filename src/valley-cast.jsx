import React from "react";
import {AgentFigure,SheetPiece} from "./office-team.jsx";
import {Holding} from "./valley-hands.jsx";
import "./valley.css";

// Anchor the chin and trace the collar on each of the original four sheets.
// The side-view body, bent legs, sleeves and hands are drawn in stage units.
// A seated figure looks left. Its chair pivot is (133, 105), floor at y=150.
const collars=[
  [211,114,259,-1,"148 276L163 310 175 299 218 342 245 300 253 307 254 280"],
  [502,132,290,-1,"441 307L473 343 485 331 511 357 536 337 549 345 561 310"],
  [813,111,248,1,"747 266L772 307 811 321 849 306 879 258"],
  [208,161,324,1,"127 342L139 391 179 391 179 362 241 362 241 391 274 391 291 342"],
  [511,121,300,1,"458 316L466 349 484 339 511 363 536 339 553 348 564 313"],
  [816,164,325,1,"738 350L748 408 772 408 776 374 790 368 815 392 842 371 854 376 859 409 881 409 895 350"],
  [237,103,246,-1,"185 257Q236 310 282 262"],
  [511,142,282,1,"451 301L468 340 485 324 538 324 551 340 566 298"],
  [790,134,273,1,"721 287L741 304 756 292 752 321 773 304 785 334 820 306 834 318 858 285"],
  [214,125,273,-1,"161 284L209 374 240 372 269 282"],
  [510,155,311,-1,"459 336Q505 377 565 336"],
  [811,108,270,1,"752 271L760 319 782 298 800 326 823 303 846 322 862 273"]
];
const outfits=[
  // vest or shirt, sleeve, trousers, skin, shoes
  ["#56858a","#f3dfbd","#44414a","#f1b890","#936146"],
  ["#799487","#799487","#a97b59","#f1bc98","#60423a"],
  ["#6883a0","#6883a0","#d3b28d","#985a41","#e2d0a8"],
  ["#803043","#803043","#403e4c","#f9c7a7","#493939"],
  ["#c0a17a","#c0a17a","#d4ba99","#f9c69d","#946c50"],
  ["#739586","#739586","#485762","#ce8d67","#494347"],
  ["#607187","#607187","#d6b895","#f6c3a2","#a5724a"],
  ["#aa5b40","#aa5b40","#3d4050","#eeb291","#4c3838"],
  ["#b39a73","#d4bea2","#41383a","#c3845c","#4c4038"],
  ["#784059","#784059","#bf9775","#c88765","#845336"],
  ["#d8b388","#d8b388","#584039","#ffcbab","#634339"],
  ["#607991","#607991","#494147","#d28d6a","#52392f"]
];
export const accent=i=>outfits[i][0];
export const complexion=i=>outfits[i][3];
export function rhythm(i){
  const cycle=12+(i*7%11)*.61;
  return {
    "--phase":(-.73*i-.23)+"s","--beat":(.59+i%5*.031)+"s","--breath":(5.2+i%4*.67)+"s",
    "--consider":cycle+"s","--stagger":(-cycle*((5*i+4)%12)/12)+"s"
  };
}

// Left eye, right eye, baseline and eyelid radii in unscaled sheet units.
// A pair closes together. Frames and brows remain part of the source art.
const eyes=[
  [202,239,198,11,6],[499,539,229,12,8],[790,826,187,11,6],
  [183,234,258,14,10],[486,537,226,12,9],[787,842,259,14,10],
  [227,264,183,11,6],[493,533,224,10,6],[768,806,211,11,6],
  [206,247,204,11,7],[499,545,245,12,9],[777,819,202,12,8]
];
export function Eyelids({i}){
  const [a,b,y,rx,ry]=eyes[i];
  return <g className="sv-eyelids" style={{"--blink":(3.9+(i*7%11)*.215)+"s","--offset":(-1.83*i-.47)+"s"}}>
    {[a,b].map(x=><g key={x} transform={`translate(${x} ${y})`}>
      <ellipse {...{rx,ry}} stroke="none" fill={complexion(i)}/>
      <path d={`M${1-rx} 0 Q0 5 ${rx-1} 0`} stroke="#422933" strokeWidth="2.7" fill="none"/>
    </g>)}
  </g>;
}

export function Standing({i}){
  return <AgentFigure index={i} style={rhythm(i)}><Eyelids i={i}/></AgentFigure>;
}

export function Face({i}){
  const [x,top,y,dir,edge]=collars[i],s=36/(y-top);
  return <g transform={`scale(${s*dir} ${s}) translate(${-x} ${-y})`}>
    <SheetPiece index={i} cut={`M0 0V180L${edge}L1024 180V0Z`}/>
    <Eyelids i={i}/>
  </g>;
}

function Chair({i}){
  const upholstery=["#538684","#795677","#658c75","#b86e60","#52728b","#69646b"][i%6];
  return <g fill="#524750">
    <path d="M132 106h7v28h-7zM129 122h13v14h-13z"/>
    <path d="M135 131l-28 9 1 3 25-5-3 8h6l3-8 23 6 1-4-24-9z"/>
    {[108,133,162].map((x,j)=><g key={x} transform={`translate(${x} ${j===1?147:144})`}>
      <circle r="3.5" fill="#403640"/><circle r="1.5" fill="#918185" stroke="none"/>
    </g>)}
    <path d="M145 107Q165 102 166 72" fill="none" strokeWidth="6"/>
    <path d="M160 99L167 68" stroke="#807378" strokeWidth="2"/>
    <path d="M139 58Q140 51 160 51Q174 50 172 64L169 84Q168 91 161 91H141Z" fill={upholstery}/>
    <path d="M163 54Q169 54 167 68L164 85Q163 89 157 90H141" fill="none"/>
    <path d="M164 55Q168 55 165 70" fill="none" stroke="#fff4c4" opacity=".55"/>
    <path d="M105 101Q106 96 112 96H158Q164 96 162 105L160 110Q136 116 105 110Z" fill={upholstery}/>
    <path d="M106 106Q138 111 162 104L160 110Q136 116 105 110Z" fill="#392337" opacity=".34"/>
    <path d="M114 115h18" strokeWidth="3"/>
  </g>;
}
function Legs({i}){
  const [,,pants,skin,shoe]=outfits[i],skirt=i===1||i===10;
  return <g className="sv-knees">
    {[true,false].map(far=><g key={String(far)} transform={far?"translate(-13 -5)":undefined}>
      <g className={far?"sv-heel":undefined}>
        <path d="M105 133L104 146Q93 150 79 147Q76 143 82 141L94 133Z" fill={shoe}/>
        <path d="M79 145Q89 147 105 144V148Q83 151 79 147Z" fill="#342930" strokeWidth=".9"/>
        <path d="M87 141l7 1m-4-4 7 1" stroke="#fff3cf" opacity=".5" strokeWidth="1"/>
      </g>
      <path d="M136 88Q143 98 133 104L107 108L106 125 108 136Q101 140 92 136L90 110Q86 93 97 92L118 88Z"
        fill={skirt?(i===1?skin:"#876960"):pants}/>
      <path d="M134 96L107 100Q100 103 104 110L101 128 94 133 107 136 107 107 135 103Z" fill="#301927" opacity=".24" stroke="none"/>
      {!skirt&&<path d="M94 131l8 2m3-21-8-4 6 6" strokeWidth="1" fill="none" opacity=".44"/>}
      {far&&<path d="M76 137L115 113 134 101 136 91 92 91Q85 92 89 110L92 134Z" fill="#321927" opacity=".22" stroke="none"/>}
    </g>)}
    {skirt&&<>
      <path d="M115 83L86 90Q70 92 74 108L88 121 110 118 112 107Q156 111 151 87Z" fill={pants}/>
      <path d="M149 95Q133 103 108 101L90 116 110 118 112 107Q153 110 149 95Z" fill="#452630" opacity=".26" stroke="none"/>
      <path d="M84 93L81 110M95 95L89 115M104 97L99 115" fill="none" strokeWidth="1" opacity=".5"/>
    </>}
  </g>;
}
function Shirt({i}){
  const [shirt]=outfits[i];
  return <g>
    <path d="M119 40Q109 43 109 58L112 78 111 90Q129 96 153 92L152 84 155 59Q153 44 139 41Z" fill={shirt}/>
    <path d="M113 64L124 83 134 85 139 65 151 68 152 91Q130 94 112 89L115 81Z" stroke="none" fill="#321d2e" opacity=".22"/>
    {i===10?<path d="M110 60h38m-36 16h38" stroke="#809782" strokeLinecap="butt" strokeWidth="8"/>:
      i===7||i===2||i===8?<path d="M116 46L120 90H128L138 46Z" fill="#f5e5c2"/>:
      i===9?<path d="M113 45L122 66 138 46L132 41H119Z" fill="#ead6b8"/>:
      [1,5,11].includes(i)?<path d="M120 45L123 88M125 58l1 25" strokeDasharray="24 0 2 5" opacity=".66"/>:null}
    <path d="M131 86l-15 1 11 2M112 68l6 6" fill="none" strokeWidth="1" opacity=".5"/>
    <g className="sv-nod">
      <g transform="translate(125 39) rotate(-6)"><Face i={i}/></g>
    </g>
  </g>;
}
function Arm({i,far,typing,action}){
  const [,sleeve,,skin]=outfits[i];
  return <g transform={far?"translate(-13 -5)":undefined}>
    <path d="M139 50Q151 44 154 58L152 79Q150 88 138 86L135 79 137 63"
      fill={sleeve}/>
    <path d="M146 53Q150 54 149 65M139 62L138 74" stroke="#ffe1ba" opacity=".52" fill="none"/>
    {i===2&&<path d="M137 62L153 56V65L137 72Z" fill="#d4b590" strokeWidth="1"/>}
    {i===10&&<path d="M138 57L153 60 152 67 137 64Z" stroke="none" fill="#75917e"/>}
    {i===4&&<path d="M137 67Q146 69 153 66L152 81Q149 89 136 85Z" fill={skin}/>}
    {!far&&["coffee","read","water"].includes(action)?
      <Holding action={action} skin={skin} sleeve={i===4||i===11?skin:sleeve}/>:
    <g className={typing&&!far?"sv-ponder":undefined}>
      <g className={typing?"sv-wrist":action==="spin"?"sv-fader":"sv-rest"}>
        <g className={typing?(far?"sv-reach sv-far":"sv-reach"):undefined}>
          <g className={typing?"sv-fingers":undefined}>
            <path d="M116 75L104 74Q101 74 98 76L91 80Q88 84 95 83L101 82Q106 84 112 82L118 83Z" fill={skin}/>
            <path d="M94 83l6-4m-1 4 5-3m-1 2 5-2" strokeWidth=".9" fill="none"/>
          </g>
          <path d="M146 76Q141 72 133 74L112 72 110 84Q128 89 145 87Q151 86 151 80"
            fill={i===4||i===11?skin:sleeve}/>
          <path d="M113 82L134 84 145 82 140 79 150 78Q154 92 113 84" stroke="none" fill="#442239" opacity=".24"/>
          <path d="M119 76l13 1M143 77l-6 2" stroke="#ffedcb" strokeWidth="1" opacity=".57"/>
          {i!==4&&<path d={i===11?"M128 74L137 73 135 87 126 87Z":"M112 72l6 .5-2 13-6-1Z"} fill={i===10?"#709181":sleeve} strokeWidth="1"/>}
          {i===10&&<path d="M125 74l8 .5-2 12-8-.5Z" stroke="none" fill="#709181"/>}
          {i===0&&!far&&<><path d="M109 74l-1 9" strokeWidth="4"/><circle cx="108.5" cy="78" r="2.3" fill="#e9cf9d" strokeWidth="1"/></>}
        </g>
      </g>
    </g>}
    {far&&<path d="M137 68L110 70 92 82 112 84 134 87 144 86Z" fill="#371a22" stroke="none" opacity=".18"/>}
  </g>;
}

export function Seated({i,typing=false,bench=false,action="rest"}){
  return <g className="sv-person" data-actor={i+1} data-action={typing?"typing":"seated"} data-gesture={typing?"type":action}
    stroke="#392630" strokeWidth="1.6" strokeLinejoin="round" strokeLinecap="round" style={rhythm(i)}>
    <ellipse cx="122" cy="145" rx="51" ry="7" fill="#2f1c2a" opacity=".26" stroke="none"/>
    {!bench&&<Chair i={i}/>}
    <Legs i={i}/>
    <g className="sv-sit">
      <g className="sv-lean">
        <Arm {...{i,typing,action}} far/>
        <Shirt i={i}/>
        <Arm {...{i,typing,action}}/>
      </g>
    </g>
  </g>;
}
