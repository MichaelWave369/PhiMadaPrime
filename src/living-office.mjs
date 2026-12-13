// Session-only choreography. No native imports, clock, storage or dispatch.
const room=(id,name,x,y,seats,pose,width=220)=>Object.freeze({
  id,name,x,y,seats,pose,width,door:x+width/2
});
export const ROOMS=Object.freeze([
  room("office","Main office",0,0,Array.from({length:12},(_,i)=>[39+i%6*72,i<6?104:196]),"At desk",440),
  room("conference","Conference room",440,0,[[494,128],[605,128],[494,188],[605,188]],"Seated"),
  room("break","Break room",660,0,[[706,184],[760,184],[829,184]],"Coffee break"),
  room("patio","Outdoor patio",880,0,[[931,166],[986,166],[1045,166]],"Fresh air"),
  room("parking","Parking lot",0,320,[[60,490],[160,490]],"Parked"),
  room("garage","Garage",220,320,[[280,490],[380,490]],"In garage"),
  room("server","Server room",440,320,[[486,506],[614,506]],"Visiting"),
  room("lunch","Lunchroom",660,320,[[708,438],[832,438],[708,500],[832,500]],"Lunch"),
  room("bath","Bathroom",880,320,[[990,492]],"Private break")
]);
export const byId=id=>ROOMS.find(r=>r.id===id);
export const number=i=>String(i+1).padStart(2,"0");
export function start(){
  return {tick:0,rotation:false,turn:0,people:ROOMS[0].seats.map((pos,i)=>({
    room:"office",seat:i,pos,path:[],facing:1,returnAt:null
  }))};
}
function walkway(r,[x,y]){
  if(r.id==="office"){
    // Desk banks are separated by an aisle with a central exit.
    return [[x,139],[r.door,139]];
  }
  const aisle=r.y?389:215;
  return [[x,aisle],[r.door,aisle]];
}
function route(p,r,seat){
  const from=byId(p.room),target=r.seats[seat];
  return [...walkway(from,p.pos),[from.door,275],[r.door,275],
    ...walkway(r,target).reverse(),target];
}
export function freeSeat(state,i,id){
  const p=state.people[i],r=byId(id);
  if(!Number.isInteger(i)||!p||!r||p.path.length||p.room===id)return -1;
  if(id==="office")return i;
  return r.seats.findIndex((_,seat)=>!state.people.some(other=>other.room===id&&other.seat===seat));
}
export function move(state,i,id,automatic=false,instant=false){
  const seat=freeSeat(state,i,id);
  if(seat<0)return state;
  const r=byId(id);
  const people=state.people.map((p,k)=>k!==i?p:{...p,room:id,seat,
    pos:instant?r.seats[seat]:p.pos,path:instant?[]:route(p,r,seat),
    returnAt:automatic?state.tick+280:null});
  return {...state,people};
}
function advance(p){
  if(!p.path.length)return p;
  let [x,y]=p.pos,remaining=10,path=p.path,facing=p.facing;
  while(path.length&&remaining>0){
    const [a,b]=path[0],dx=a-x,dy=b-y,dist=Math.hypot(dx,dy);
    if(dx)facing=Math.sign(dx);
    if(dist>remaining){
      x+=dx*remaining/dist;y+=dy*remaining/dist;break;
    }
    x=a;y=b;remaining-=dist;path=path.slice(1);
  }
  return {...p,pos:[x,y],path,facing};
}
const rounds=["break","patio","lunch","conference","garage","parking"];
export function step(state){
  const tick=state.tick+1;
  let next={...state,tick,people:state.people.map(advance)};
  next.people.forEach((p,i)=>{
    if(p.returnAt!==null&&p.returnAt<=tick)next=move(next,i,"office");
  });
  if(next.rotation&&tick%120===1){
    const i=next.turn%12;
    if(next.people[i].room==="office")next=move(next,i,rounds[(next.turn+Math.floor(next.turn/12))%rounds.length],true);
    next.turn++;
  }
  return next;
}
export function simulation(state,action){
  switch(action.type){
    case "step":return step(state);
    case "move":return move(state,action.index,action.room,false,action.instant);
    case "settle":return {...state,rotation:false,people:state.people.map(p=>({
      ...p,pos:byId(p.room).seats[p.seat],path:[],returnAt:null
    }))};
    case "rotate":return {...state,rotation:!state.rotation};
    case "reset":return start();
    default:return state;
  }
}

// Only bounded labels leave this projection. Inbox state is never an inference
// observation or a success receipt. Avoid displaying task text on the floor.
export function deskSignal(tasks,desk){
  let last=null;
  for(const task of tasks){
    if(task?.desk!==desk||!["queued","held","active"].includes(task.stage)||!Array.isArray(task.history))continue;
    const event=task.history.at(-1),at=event?.at??task.created;
    if(!Number.isSafeInteger(at)||at>8640000000000000||at<0||at<(last?.at??0))continue;
    let kind=task.stage==="held"?"held":event?.change?.kind;
    if(!["held","convened","reviewed","replied"].includes(kind))kind="filed";
    last={at,kind,label:{held:"Task on hold",filed:"Open assignment",convened:"Table linked",
      reviewed:"Human review linked",replied:"Reply linked"}[kind]};
  }
  return last;
}
