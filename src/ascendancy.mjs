export const CLASS_IDS=Object.freeze(["Architect","Researcher","Mathematician","Compute Specialist","Compute Specialist","Compute Specialist","Compute Specialist","Memory Specialist","Engineer","Engineer","Guardian","Guardian"]);
export const ascKey=id=>"phimada.ascendancy.v1."+id;
export const REGISTRY=Object.freeze({model:Object.freeze({slot:"mainHand",kind:"ollama",executionAuthority:false})});
const check=(good,why)=>{if(!good)throw Error(why);};
const exact=(a,keys)=>a&&typeof a==="object"&&!Array.isArray(a)&&Object.keys(a).length===keys.length&&keys.every(k=>Object.hasOwn(a,k));
const safe=(s,len)=>typeof s==="string"&&s.length>0&&s.length<=len&&s.trim()===s&&!/[\p{Cc}\p{Cf}]/u.test(s);
const pin=p=>exact(p,["kind","name","digest"])&&p.kind==="ollama"&&safe(p.name,160)&&/^[0-9a-f]{64}$/.test(p.digest);
const slot=s=>exact(s,["label","mainHand","locked"])&&safe(s.label,32)&&typeof s.locked==="boolean"&&(s.mainHand===null||pin(s.mainHand));
const payload=p=>exact(p,["active","sets"])&&[null,0,1].includes(p.active)&&Array.isArray(p.sets)&&p.sets.length===2&&p.sets.every(slot)&&(p.active===null||p.sets[p.active].mainHand!==null);
const equal=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
export function readCharacter(store,id) {
  check(safe(id,80)&&/^[\w-]+$/.test(id),"Invalid personnel identity.");
  const raw=store.getItem(ascKey(id));
  if(raw===null)return {raw,record:{schema:1,id,revision:0,state:{active:null,sets:[{label:"Set I",mainHand:null,locked:false},{label:"Set II",mainHand:null,locked:false}]},previous:null,last:"not_saved"}};
  let record;
  try{check(raw.length<=8192); record=JSON.parse(raw);}catch{throw Error("Saved loadouts are damaged; nothing was replaced.");}
  check(exact(record,["schema","id","revision","state","previous","last"])&&record.schema===1&&record.id===id&&Number.isSafeInteger(record.revision)&&record.revision>0&&record.revision<Number.MAX_SAFE_INTEGER&&payload(record.state)&&payload(record.previous)&&["save","activate","duplicate","lock","unlock","rollback"].includes(record.last),"Saved loadouts are invalid; nothing was replaced.");
  return {raw,record};
}
export function modelInventory(rows) {
  check(Array.isArray(rows)&&rows.length<=2048,"Invalid local model inventory.");
  const seen=new Set();
  return rows.map(({name,digest,compatible,bytes})=>{
    const item={kind:"ollama",name,digest};
    check(pin(item)&&typeof compatible==="boolean"&&!seen.has(name),"Invalid or ambiguous local model inventory.");
    seen.add(name);
    return {item,compatible,bytes:Number.isSafeInteger(bytes)&&bytes>=0?bytes:null};
  });
}
const available=(item,rows)=>item&&rows.some(r=>r.compatible&&r.item.name===item.name&&r.item.digest===item.digest);
export function propose(snapshot,action,rows) {
  const {record}=snapshot,state=structuredClone(record.state),i=action.index, kind=action.kind;
  check(kind==="rollback"||[0,1].includes(i),"Unknown loadout.");
  const current=state.sets[i];
  switch(kind){
    case "save":
      check(!current.locked,"Unlock this set before editing.");
      check(safe(action.label,32)&&(action.item===null||pin(action.item)&&available(action.item,rows)),"Invalid label or unavailable model pin.");
      current.label=action.label; current.mainHand=structuredClone(action.item);
      if(current.mainHand===null&&state.active===i)state.active=null;
      break;
    case "activate":
      check(available(current.mainHand,rows),"Exact compatible model not available. Refresh inventory.");
      state.active=i; break;
    case "duplicate":
      check(!current.locked,"Unlock the destination before duplicating.");
      check(state.active!==i,"Switch away from the destination before replacing it.");
      check(!state.sets[1-i].mainHand||available(state.sets[1-i].mainHand,rows),"Source model pin is unavailable.");
      current.mainHand=state.sets[1-i].mainHand; break;
    case "lock": case "unlock": current.locked=kind==="lock"; break;
    case "rollback":{
      const previous=record.previous;
      check(previous&&previous.sets.every((set,j)=>!state.sets[j].locked||equal(set,state.sets[j])),"No restorable snapshot, or rollback would change a locked set.");
      check(previous.active===null||available(previous.sets[previous.active].mainHand,rows),"Previous active model pin is unavailable.");
      return structuredClone(previous);
    }
    default: throw Error("Unknown loadout operation.");
  }
  return state;
}
export async function commitCharacter({store,id,snapshot,action,expected,loadInventory,locks,guard}){
  check(typeof locks?.request==="function","Exclusive local storage lock is unavailable.");
  return locks.request(ascKey(id),async ()=>{
    check(guard(),"Working Office is off.");
    const current=readCharacter(store,id);
    check(current.raw===snapshot.raw,"Loadouts changed. Preview again.");
    const rows=["lock","unlock"].includes(action.kind)?[]:await loadInventory();
    check(guard()&&readCharacter(store,id).raw===current.raw,"Working Office or local data changed. Preview again.");
    const state=propose(current,action,rows);
    check(equal(state,expected),"Preview changed. Review it again.");
    check(!equal(state,current.record.state),"Nothing changed.");
    const record={...current.record,revision:current.record.revision+1,state,previous:current.record.state,last:action.kind};
    store.setItem(ascKey(id),JSON.stringify(record));
    return readCharacter(store,id);
  });
}
