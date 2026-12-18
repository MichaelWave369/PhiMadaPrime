import React,{useLayoutEffect,useRef,useState} from "react";
import {invoke} from "@tauri-apps/api/core";
import {readTranscript} from "./academy-transcript.mjs";
import {readRoster} from "./staffing.mjs";
import {PassiveTree} from "./ascendancy-passives.jsx";
import {ExperienceLedger} from "./ascendancy-experience.jsx";
import {AscendancyHall} from "./ascendancy-hall.jsx";
import {AscendancyAnc} from "./ascendancy-anc.jsx";
import {AscendancyEducation} from "./ascendancy-education.jsx";
import {CraftingFoundry} from "./ascendancy-crafting.jsx";
import {GemWorkbench} from "./ascendancy-gems.jsx";
import {CLASS_IDS,readCharacter,modelInventory,propose,commitCharacter} from "./ascendancy.mjs";

const getInventory=async()=>modelInventory(await invoke("native_staffing_inventory"));
const describe=set=>set.mainHand?set.mainHand.name+" · "+set.mainHand.digest:"Unequipped";
export default function Ascendancy({id,desk,worker,openPayroll}){
  const [opened,open]=useState(false),[snapshot,saveView]=useState(null),[inventory,models]=useState([]);
  const [inspected,observed]=useState(false),[exams,evidence]=useState(null);
  const [selected,select]=useState(0),[label,name]=useState(""),[choice,choose]=useState("");
  const [staged,stage]=useState(null),[notice,say]=useState(""),[busy,waiting]=useState(false);
  const alive=useRef(false),pending=useRef(false);
  useLayoutEffect(()=>{alive.current=true;return()=>{alive.current=false;};},[]);
  const setFrom=(s,i)=>{saveView(s);select(i);name(s.record.state.sets[i].label);choose(s.record.state.sets[i].mainHand?.digest===undefined?"":JSON.stringify(s.record.state.sets[i].mainHand));stage(null);};
  const launch=e=>{
    if(!e.nativeEvent.isTrusted)return;
    open(true);
    try{setFrom(readCharacter(localStorage,id),0);}catch(error){say(error.message);}
    readTranscript(localStorage,desk).then(({data})=>{if(alive.current)evidence(data.events.filter(x=>x.event.kind==="exam").map(({event,sha256})=>({event,sha256})).reverse().slice(0,8));}).catch(()=>{if(alive.current)evidence(false);});
  };
  async function refresh(e){
    if(!e.nativeEvent.isTrusted||pending.current)return;
    pending.current=true;waiting(true);stage(null);observed(false);models([]);
    try{const rows=await getInventory();if(alive.current){models(rows);observed(true);say(rows.length+" advertised local models. No model loaded.");}}
    catch(error){if(alive.current)say("Model inventory unavailable: "+String(error));}
    finally{pending.current=false;if(alive.current)waiting(false);}
  }
  const prep=(e,kind)=>{
    if(!e.nativeEvent.isTrusted||pending.current)return;
    try{
      const action={kind,index:selected,label,item:choice===""?null:JSON.parse(choice)};
      stage({action,expected:propose(snapshot,action,inventory)});say("Preview only. Nothing saved.");
    }catch(error){stage(null);say(error.message);}
  };
  async function apply(e){
    if(!e.nativeEvent.isTrusted||pending.current||!staged)return;
    pending.current=true;waiting(true);
    try{
      const next=await commitCharacter({store:localStorage,id,snapshot,...staged,loadInventory:getInventory,locks:navigator.locks,guard:()=>alive.current});
      if(alive.current){setFrom(next,selected);say("Saved revision "+next.record.revision+". No roster change, model load or dispatch.");}
    }catch(error){if(alive.current){stage(null);say(String(error));}}
    finally{pending.current=false;if(alive.current)waiting(false);}
  }
  if(!opened)return <button type="button" onClick={launch}>Open ΦAscendancy</button>;
  const state=snapshot?.record.state, set=state?.sets[selected];
  const choices=inventory.filter(r=>r.compatible);
  const skillPin=state?.active!=null?state.sets[state.active].mainHand:null;
  const inventoryConfirmed=!!skillPin&&choices.some(({item})=>item.name===skillPin.name&&item.digest===skillPin.digest);
  const known=choices.some(r=>JSON.stringify(r.item)===choice);
  let roster="Unavailable";
  try{roster=readRoster(localStorage).current[desk-1]?.pin?.name??"Unassigned";}catch{/* Read only. */}
  const size=set=>{
    const found=inventory.find(row=>row.item.name===set.mainHand?.name&&row.item.digest===set.mainHand?.digest);
    return set.mainHand?(found?.bytes!=null?" · "+(found.bytes/2**30).toFixed(2)+" GiB advertised storage; runtime memory unknown":" · Resource estimate unavailable"):"";
  };
  return <section aria-label="ΦAscendancy Character Sheet" className="worker-brief">
    <h3>ΦAscendancy · Character Sheet</h3>
    <p>{worker.name} · <code>{id}</code> · Starting class: {CLASS_IDS[desk-1]} · Desk role: {worker.role}</p>
    <p>Staffing: {roster}. Loadouts are saved plans, not staffing changes. Attributes and current qualifications are unknown here. Guardian protections stay on.</p>
    <details><summary>Academy examination history</summary>
    {exams===false?<p>Transcript unavailable or invalid.</p>:exams===null?<p>Reading local evidence…</p>:exams.length===0?<p>No retained exams.</p>:exams.map(({event,sha256})=><p key={sha256}>{event.arm} · {event.result} · {event.model.name} · <code>{event.model.digest}</code>. Historical exercise only. Receipt <code>{sha256}</code>.</p>)}
    </details>
    <GemWorkbench/>
    <CraftingFoundry/>
    <ExperienceLedger key={id} id={id} desk={desk}/>
    {state&&<AscendancyEducation key={JSON.stringify([id,skillPin,inventoryConfirmed])} id={id} desk={desk} pin={skillPin} inventoryConfirmed={inventoryConfirmed}/>}
    <AscendancyAnc key={id} id={id} desk={desk} openPayroll={openPayroll}/>
    {state&&<PassiveTree key={JSON.stringify([skillPin,inventoryConfirmed,worker.name,worker.role])}
      desk={desk} worker={worker} pin={skillPin} inventoryConfirmed={inventoryConfirmed}/>}
    {state&&<AscendancyHall key={JSON.stringify([id,skillPin,inventoryConfirmed,worker.name,worker.role])}
      id={id} desk={desk} worker={worker} pin={skillPin} inventoryConfirmed={inventoryConfirmed}/>}
    {state&&<>
      <h4>Equipment · Main hand</h4>
      <button type="button" onClick={refresh} disabled={busy}>Check local model inventory</button>
      {inspected&&inventory.some(r=>!r.compatible)&&<p>{inventory.filter(r=>!r.compatible).length} incompatible or unconfirmed tags excluded from equipment picks.</p>}
      <div aria-label="Saved weapon sets">{state.sets.map((s,i)=><p key={i}><strong>{i===0?"I":"II"} · {s.label}</strong>{state.active===i?" · Active plan":""}{s.locked?" · Locked":""}<br/>{describe(s)}{size(s)}</p>)}</div>
      <label>Edit weapon set<select disabled={busy} value={selected} onChange={e=>setFrom(snapshot,Number(e.target.value))}><option value={0}>Set I</option><option value={1}>Set II</option></select></label>
      <label>Loadout name<input value={label} maxLength={32} disabled={busy||set.locked} onChange={e=>{name(e.target.value);stage(null);}}/></label>
      <label>Main-hand model<select value={choice} disabled={busy||set.locked||!inspected} onChange={e=>{choose(e.target.value);stage(null);}}>
        <option value="">Unequipped</option>
        {choice&&!known&&<option value={choice} disabled>Saved pin · not confirmed in current inventory</option>}
        {choices.map(({item})=><option key={item.name} value={JSON.stringify(item)}>{item.name} · {item.digest.slice(0,12)}</option>)}
      </select></label>
      <p>Installed-model tags and digests are reported by the local provider, not independently verified model bytes. Compatibility is not a skill test or live resource reservation.</p>
      <div className="ascendancy-actions">
      <button type="button" disabled={busy||set.locked||!inspected} onClick={e=>prep(e,"save")}>Preview save</button>
      <button type="button" disabled={busy||!inspected} onClick={e=>prep(e,"activate")}>Preview switch</button>
      <button type="button" disabled={busy||set.locked||!inspected||state.active===selected} onClick={e=>prep(e,"duplicate")}>Preview copy from other set</button>
      <button type="button" disabled={busy} onClick={e=>prep(e,set.locked?"unlock":"lock")}>{set.locked?"Preview unlock":"Preview lock"}</button>
      <button type="button" disabled={busy||!snapshot.record.previous||!inspected} onClick={e=>prep(e,"rollback")}>Preview restore previous</button>
      </div>
      {staged&&<div aria-label="Review loadout change"><p>{staged.action.kind} · Active plan: {staged.expected.active===null?"None":staged.expected.sets[staged.expected.active].label}</p>
      {staged.expected.sets.map((s,i)=><p key={i}>{s.label}{s.locked?" · Locked":""} · {describe(s)}{size(s)}</p>)}
      <button type="button" onClick={apply} disabled={busy}>Apply exact loadout change</button>{" "}<button type="button" onClick={()=>stage(null)} disabled={busy}>Discard loadout preview</button>
      </div>}
    </>}
    <p role="status">{notice}</p>
  </section>;
}
