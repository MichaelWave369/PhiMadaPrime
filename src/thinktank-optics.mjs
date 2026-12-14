// Orthographic drawings for the ThinkTank's small vector display.
// Four phosphors, no samples from the machine or room data.
export const films=["Orrery","Ribbon","Ridgeline"];
const {sin,cos,PI}=Math,turn=2*PI;
const point=(x,y)=>x.toFixed(2)+" "+y.toFixed(2);
function orbit(t,pen){
  const spin=t*.57+.5,tilt=.43+.32*cos(t*.38);
  const project=([x,y,z])=>{
    const u=x*cos(spin)-z*sin(spin),v=x*sin(spin)+z*cos(spin);
    return point(u,y*cos(tilt)-v*sin(tilt));
  };
  const cube=(r,ink)=>{
    const corners=Array.from({length:8},(_,n)=>project([1,2,4].map(m=>n&m?r:-r)));
    corners.forEach((a,i)=>{
      for(const bit of [1,2,4])if(!(i&bit))pen[ink]+="M"+a+"L"+corners[i|bit];
    });
  };
  cube(25,0);cube(12,1);
  for(let i=0;i<3;i++){
    const b=t*.31+turn*i/3,angle=(i-1)*.44;
    for(let n=0;n<=64;n++){
      const a=n*turn/64,x=80*cos(a),y=(.21+.09*sin(b))*80*sin(a);
      const xy=point(x*cos(angle)-y*sin(angle),x*sin(angle)+y*cos(angle));
      pen[2]+=(n?"L":"M")+xy;
    }
    const x=80*cos(b*3),y=(.21+.09*sin(b))*80*sin(b*3);
    pen[1]+="M"+point(x*cos(angle)-y*sin(angle)-2.1,x*sin(angle)+y*cos(angle))+"a2.1 2.1 0 1 0 4.2 0a2.1 2.1 0 1 0-4.2 0";
  }
  for(const side of [-1,1])for(let i=0;i<12;i++){
    const h=(sin(i*.8+t*2)+1.6)*(12-i)*.77;
    pen[3]+="M"+point(side*(92+i*4.2),-h)+"V"+h.toFixed(2);
  }
}
function ribbon(t,pen){
  for(let line=0;line<14;line++){
    const k=line/13;
    for(let i=0;i<=96;i++){
      const x=i/96-.5,p=x*11+t*1.45+k*3.4;
      const y=27*sin(p)*cos(x*4.7+.5*t)+13*sin(x*11-t+k*1.6)+14*(k-.5);
      pen[line===0?1:line===13?0:line<7?2:3]+=(i?"L":"M")+point(x*276,y);
    }
  }
}
function ridges(t,pen){
  // The near ridges mask the far lines. Copper sun above the horizon.
  pen[1]="M22 -29a16 16 0 1 0 32 0a16 16 0 1 0-32 0M-135 -29h134m72 0h64";
  const high=Array(81).fill(53);
  for(let row=0;row<14;row++){
    const z=row;
    let draw=false;
    for(let i=0;i<=80;i++){
      const x=i/40-1;
      const y=38-z*3.85-(.5+.5*cos(x*5))*(7*cos(12*x+z*.7-t*1.35)+6*sin(6*x-z*.4+1.7*t)+7)
        -12*(sin(x*9+z*.22+t*.35)**2)*cos(z*.24);
      if(y<high[i]&&y<46){
        high[i]=y;
        pen[row<4?3:row<9?0:2]+=(draw?"L":"M")+point(138*x,y);draw=true;
      }else draw=false;
    }
  }
}
export function vectors(film,seconds){
  const layers=["","","",""];
  [orbit,ribbon,ridges][film](seconds,layers);
  return layers;
}
