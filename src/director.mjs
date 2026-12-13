import {advance,fresh,homesAt,locate,ids} from "./neighborhood.mjs";
import {socialView,pub} from "./pub.mjs";

// Reconstruct only the interval for which both home and social history exist.
export function episodes(world,follow=-1){
  if(!Number.isInteger(follow)||follow < -1||follow>=12)throw Error("Unknown camera");
  const reels=[];
  function cut(w,start,end,sample){
    const day=Math.floor(start/1440),base=day*1440;
    const scenes=[];
    const camera=n=>follow<0?(w.seed+day+n)%12:follow;
    for(const [n,at] of [start,...[510,750,870,1120,1290].map(t=>base+t).filter(t=>t>start&&t<=end)].entries()){
      const who=camera(n),h=homesAt(w,at)[who],p=locate(h,at,w.seed,w.club.start);
      const place=ids.includes(p.to)?"Home":p.to;
      scenes.push({at,who,place,text:p.activity+" · "+(p.moving?"Heading to ":"")+place});
    }
    let rounds=0;
    for(const e of w.club.history){
      if(e.at<start||e.at>end)continue;
      const who=camera(6+rounds++);
      const talk=socialView(w.club,e.at,who,w.seed).talks[0];
      for(const line of talk.lines)scenes.push({at:e.at,place:pub,...line,guest:line.who===who?talk.j:who});
    }
    scenes.sort((a,b)=>a.at-b.at);
    const title=rounds?"After Hours at the Stack":"A Day on the Block";
    const recap=[...new Set(scenes.map(s=>s.place))].join(" → ")+" · "+rounds+" table rounds";
    reels.push({source:sample?"Sample":"Neighborhood",day:day+1,start,end,title,recap,
      scenes:[{...scenes[0],card:"Opening",text:title},...scenes,
        {at:end,who:camera(0),card:"Daily recap",place:"Closing",text:recap}]});
  }
  if(world){
    const from=Math.max(360,world.minute-1440),today=world.minute-world.minute%1440;
    cut(world,Math.max(today,from),world.minute,false);
    if(from<today)cut(world,from,today-1,false);
  }
  cut(advance(fresh(),990),360,1350,true);
  return reels;
}
