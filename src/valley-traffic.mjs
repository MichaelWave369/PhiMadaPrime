// Layout only. Never feed display offsets back into the simulated route.
// Each 43 × 29 marker gets its own space even if all 12 leave a stop together.
// Keep the driveway cars on their vertical paths and spread the rest along the
// boulevard. Use the other lane for queues instead of sending a line of twelve
// across town. The following camera cannot move cars.
const offsets=[0,...Array.from({length:11},(_,i)=>[i+1,-i-1]).flat()];

export function trafficLayout(people){
  const cars=[];
  for(const [i,p] of people.entries()){
    if(!p.moving)continue;
    const [x,y]=p.pos;
    const east=p.path.at(-1)[0]>p.path[0][0];
    // Project the southern driveway to the edge above its painted roof.
    const lane=y===220?(east?236:204):y<220?123+(y-100)*.675:236+(y-220)*.45;
    cars.push({x,y:lane,i,side:y!==220});
  }
  const placed=[];
  layout: for(const car of cars.sort((a,b)=>Number(b.side)-Number(a.side)||a.x-b.x)){
    for(const step of offsets){
      const x=car.x+step*46;
      if(x<24||x>936)continue;
      for(const y of [car.y,car.y<=204?236:204]){
        if(placed.some(c=>Math.abs(c.y-y)<31&&Math.abs(c.x-x)<46))continue;
        placed.push({i:car.i,x,y});
        continue layout;
      }
    }
  }
  return placed;
}
