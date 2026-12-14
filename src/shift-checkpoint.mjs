import {eligible} from "./approved-shift.mjs";

const key="phimada.shift.checkpoint.v1";
const hash=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x);

export function snapshot(plan){
  return {head:plan.head,digest:plan.digest,rows:plan.tasks.map(t=>({id:t.id,state:"waiting"}))};
}

export function loadShift(store){
  const raw=store.getItem(key);
  if(raw===null)return null;
  const s=JSON.parse(raw);
  if(!hash(s.head)||!hash(s.digest)||!Array.isArray(s.rows)||!s.rows.length||s.rows.length>3||
    new Set(s.rows.map(r=>r.id)).size!==s.rows.length||
    s.rows.some(r=>typeof r.id!=="string"||!r.id||r.id.length>128||
      (r.state==="linked"&&!hash(r.receipt)))||
    !/^(linked)*(pending)?(waiting)*$/.test(s.rows.map(r=>r.state).join(""))||
    s.rows.some(r=>!["linked","pending","waiting"].includes(r.state)))throw Error("Invalid shift checkpoint.");
  return s;
}

export function saveShift(store,previous,next){
  if(JSON.stringify(loadShift(store))!==JSON.stringify(previous))throw Error("Shift checkpoint changed. Reopen the inbox.");
  if(next)store.setItem(key,JSON.stringify(next));
  else store.removeItem(key);
  if(JSON.stringify(loadShift(store))!==JSON.stringify(next))throw Error("Checkpoint write unconfirmed.");
}

export function reconcile(s,board,sessions){
  if(!Array.isArray(sessions)||sessions.some(x=>typeof x?.session_id!=="string"||!x.session_id)||!hash(board?.head))
    throw Error("Cannot verify local history.");
  const rows=s.rows.map(row=>{
    const t=board.tasks.find(t=>t.id===row.id);
    const reply=t?.history.find(e=>e.change.kind==="replied")?.change;
    const attempted=sessions.some(x=>x.session_id===row.id);
    let status="Hold for inspection";
    if(reply&&hash(reply.digest)&&row.state!=="waiting"&&(!row.receipt||row.receipt===reply.digest))
      status="Linked in inbox";
    else if(t&&eligible(t)&&row.state==="waiting"&&!attempted&&board.head===s.head)status="Untouched";
    return {id:row.id,status};
  });
  const held=rows.some(r=>r.status==="Hold for inspection");
  const ids=held?[]:rows.filter(r=>r.status==="Untouched").map(r=>r.id);
  if(ids.length&&(sessions.length+ids.length>64||board.count+ids.length>512))
    throw Error("Insufficient history or inbox capacity.");
  return {rows,ids,head:board.head};
}
