import {pub,startClub,decodeClub,tickClub} from "./pub.mjs";
import {PERSONNEL} from "./office-themes.mjs";

export const key="phimada.fiction.neighborhood.v1";
export const colors=["#db7558","#6698b8","#6ea681","#a584bb","#d5a34f"];
export const hobbies=["Records","Books","Garden"];
export const publicPlaces=["Office","Patio","Park","Arcade",pub];
export const ids=PERSONNEL.map(p=>p.id);
const places=[...ids,...publicPlaces];
export const fresh=()=>({version:1,minute:360,club:startClub(360),seed:369,homes:ids.map((id,i)=>({
  id,roof:i%colors.length,hobby:i%3,shift:0
})),events:[]});

function validHome(h){
  return h&&ids.includes(h.id)&&Number.isInteger(h.roof)&&!!colors[h.roof]&&
    Number.isInteger(h.hobby)&&!!hobbies[h.hobby]&&[-30,0,30].includes(h.shift);
}
const clean=({id,roof,hobby,shift})=>({id,roof,hobby,shift});
export function decode(raw){
  if(raw===null)return fresh();
  if(raw.length>50000)throw Error("Oversized world");
  const s=JSON.parse(raw);
  if(s?.version!==1||!Number.isInteger(s.minute)||s.minute<360||s.minute>1e9||
    !Number.isInteger(s.seed)||s.seed<1||s.seed>999999||
    !Array.isArray(s.homes)||s.homes.length!==12||!s.homes.every((h,i)=>validHome(h)&&h.id===ids[i])||
    !Array.isArray(s.events)||s.events.length>96)throw Error("Invalid world");
  let last=360;
  const events=s.events.map(e=>{
    if(!validHome(e)||!Number.isInteger(e.at)||e.at<last||e.at>s.minute)throw Error("Invalid edit");
    last=e.at;
    return {...clean(e),at:last};
  });
  return {version:1,minute:s.minute,club:decodeClub(s.club,s.minute),seed:s.seed,homes:s.homes.map(clean),events};
}
export function homesAt(s,minute){
  const homes=s.homes.slice();
  for(const event of s.events)if(event.at<=minute)homes[ids.indexOf(event.id)]=clean(event);
  return homes;
}
export function edit(s,home){
  if(!validHome(home)||s.events.length>=96)return s;
  return {...s,events:[...s.events,{...clean(home),at:s.minute}]};
}
export function advance(s,minutes){
  if(!Number.isInteger(minutes)||minutes<=0||s.minute+minutes>1e9)return s;
  const minute=s.minute+minutes,cut=minute-1440;
  return {...s,minute,club:tickClub(s.club,s.minute,minute),homes:homesAt(s,cut),events:s.events.filter(e=>e.at>cut)};
}
export const clock=m=>String(Math.floor(m/60)%24).padStart(2,"0")+":"+String(m%60).padStart(2,"0");
export const point=name=>{
  const i=ids.indexOf(name);
  if(i>=0)return [80+160*(i%6),i<6?100:340];
  return [160+160*publicPlaces.indexOf(name),220];
};
// Residential lanes join a single boulevard. Every trip uses the same junctions.
export function route(from,to){
  if(!places.includes(from)||!places.includes(to))throw Error("Unknown stop");
  const a=point(from),b=point(to);
  if(from===to)return [a];
  return [a,[a[0],220],[b[0],220],b].filter((p,i,v)=>!i||p.some((x,j)=>x!==v[i-1][j]));
}
function along(path,f){
  const length=([x,y],[u,v])=>Math.abs(x-u)+Math.abs(y-v);
  let distance=f*path.slice(1).reduce((n,p,i)=>n+length(path[i],p),0);
  for(let i=1;i<path.length;i++){
    const a=path[i-1],b=path[i],d=length(a,b);
    if(distance<=d)return a.map((x,j)=>x+(b[j]-x)*distance/d);
    distance-=d;
  }
  return path.at(-1);
}
export function locate(home,minute,seed,since=Infinity){
  const {id,shift,hobby}=home,i=ids.indexOf(id),day=Math.floor(minute/1440),t=minute%1440;
  const mix=Math.imul(day+1,2654435761)^Math.imul(seed+i,2246822519);
  const offset=(mix>>>0)%16;
  const plan=[[0,id,"Rest"],[360,id,"Breakfast"],[420+shift+offset,"Office","Morning shift"],
    [720,i%2?"Patio":"Park","Lunch"],[780,"Office","Afternoon shift"],
    [1020+shift+offset,id,"Home"],[1080+offset,hobby===2?"Park":"Arcade","Evening outing"],
    ...(day*1440+1140>=since?[[1140,pub,"Pub night"],[1230,hobby===2?"Park":"Arcade","Evening walk"]]:[]),
    [1260+offset,id,hobbies[hobby]],[1320,id,"Rest"]];
  const k=plan.findLastIndex(([at])=>t>=at),[at,to,activity]=plan[k],from=plan[k-1]?.[1]??id;
  const moving=from!==to&&t-at<15,path=route(from,to);
  return {id,to,from,moving,activity:moving?"En route":activity,
    pos:moving?along(path,(t-at)/15):point(to),path,next:plan[k+1]?.[0]??1440};
}
