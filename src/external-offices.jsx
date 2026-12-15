import React,{useEffect,useState} from "react";
import {invoke} from "@tauri-apps/api/core";
import {DeskPortrait} from "./valley-desk.jsx";

const rooms=[
  ["Mikey","Shared mission board",0,"Review all briefs and returned evidence."],
  ["Relay","Right Hand",6,"List blockers, name the next decision and prepare the handoff."],
  ["Ori","Research & Review",1,"Challenge assumptions, check math and evidence, and preserve disagreements."],
  ["Astra","Engineering",11,"Review the scoped build brief. Return PR links, test results and blockers."]
];
export const officeRooms=import.meta.env.VITE_PUBLIC_PAGES?[]:rooms.map(([name])=>["office-"+name,name+"’s office","▥"]);
const prefix=name=>"[Office/"+name+"] ";
const owner=title=>rooms.slice(1).find(([name])=>title.startsWith(prefix(name)));
const size=s=>new TextEncoder().encode(s).length;

// Sessions are cards on one native Round Table ledger. The title is a filter,
// never an identity claim. Only the objective goes into a new portable packet.
export function ExternalOffices({page,open}){
  const room=officeRooms.findIndex(([id])=>id===page);
  const [name,role,,scope]=rooms[room];
  const [target,pick]=useState(room||1),[title,label]=useState(""),[text,write]=useState("");
  const [board,list]=useState([]),[view,show]=useState(null),[notice,say]=useState("");
  const [stage,review]=useState(null),[digest,hash]=useState(""),[busy,wait]=useState(false);
  const [recipient,job,,request]=rooms[target];
  const objective=[recipient+" · "+job,request,title.trim(),text.trim()].join("\n");
  const cards=board.filter(s=>owner(s.title)&&(room===0||owner(s.title)[0]===name));
  useEffect(()=>{
    let live=true;
    invoke("native_round_list").then(rows=>{if(live)list(existing=>[...existing,...rows.filter(r=>!existing.some(v=>v.id===r.id))]);},err=>{if(live)say(String(err));});
    return ()=>{live=false;};
  },[]);
  const click=action=>async e=>{
    if(busy||!e.nativeEvent.isTrusted)return;
    wait(true);say("");review(null);
    try{await action();}catch(err){say(String(err));}finally{wait(false);}
  };
  function display(v){
    show(v);hash("");
    list(rows=>[{id:v.id,title:v.title,head:v.head},...rows.filter(s=>s.id!==v.id)]);
  }
  async function create(){
    display(await invoke("native_round_create",{id:crypto.randomUUID(),title:prefix(recipient)+title.trim(),objective}));
    label("");write("");say("Saved on the shared board. Nothing sent.");
  }
  const base=view&&{id:view.id,head:view.head};
  async function packet(){
    const result=await invoke("native_round_packet",{...base,refs:[]});
    if(!result)return say("Export canceled. Reopen the card before retrying.");
    display(await invoke("native_round_open",{id:view.id}));
    say("Saved locally. Share manually. Request SHA-256 "+result.sha256);
  }
  async function receive(){
    const result=await invoke("native_round_import",{...base,digest:stage.digest});
    if(!result)return say("Import canceled.");
    display(result);say("Unsigned reply retained as advice. No authority granted.");
  }
  return <section className="tt-panel tt-table-room">
    <nav className="office-wing" aria-label="ThinkTank floor plan">
      {rooms.map(([person,,i],k)=><button key={person} aria-current={room===k?"page":undefined}
        disabled={busy} onClick={()=>open(officeRooms[k][0])}>
        <DeskPortrait index={i} pose={k===2?"Reading":"Working"}/>{person}
      </button>)}
    </nav>
    <header className="tt-panel-head"><small>{room?"External · not connected":"Private · Round Table"}</small>
      <h3>{name} · {role}</h3><p>{scope} Manual file exchange only. No execution authority.</p></header>
    <p role="status">{notice}</p>
    <fieldset disabled={busy}><legend>Shared mission board · {room?name:"All offices"} · {cards.length}</legend>
      {cards.map(card=><button key={card.id} aria-pressed={card.id===view?.id}
        onClick={click(async()=>display(await invoke("native_round_open",{id:card.id})))}>{card.title}</button>)}
      {!cards.length&&<p>No saved briefs in this view.</p>}
    </fieldset>
    <details open={!view}><summary>New mission brief</summary>
      <fieldset disabled={busy}>
        {!room&&<label>Office<select value={target} onChange={e=>pick(Number(e.target.value))}>
          {rooms.slice(1).map(([person],i)=><option key={person} value={i+1}>{person}</option>)}
        </select></label>}
        <label>Mission title<input value={title} onChange={e=>label(e.target.value)}/></label>
        <label>Scope and evidence<textarea placeholder={request} rows={4} value={text} onChange={e=>write(e.target.value)}/></label>
        <button disabled={!title.trim()||!text.trim()||size(prefix(recipient)+title.trim())>100||size(objective)>1200}
          onClick={click(create)}>Save brief locally</button> {size(objective)} / 1200 bytes · title with office up to 100 bytes
      </fieldset>
    </details>
    {view&&<fieldset disabled={busy}><legend>{view.title}</legend>
      <pre>{view.objective}</pre>
      {view.rows.map(({seq,event:e})=>e.kind==="imported"?<article key={seq}>
        <b>Unsigned · claimed author {e.reply.author}</b><pre>{e.reply.text}</pre>
        <details><summary>Reply provenance</summary>Reply SHA-256 {e.sha256}
          <pre>{JSON.stringify(e.reply,null,2)}</pre></details>
      </article>:e.kind==="packet_prepared"?<p key={seq}>Request SHA-256 {e.sha256}</p>:
        ["disagreement","note"].includes(e.kind)?<p key={seq}>{e.kind} · {e.text}</p>:null)}
      <button onClick={click(()=>review({export:true}))}>Preview brief</button>
      <label>Separately verified reply SHA-256<input value={digest} onChange={e=>{hash(e.target.value);review(null);}}/></label>
      <button disabled={!/^[a-f0-9]{64}$/i.test(digest.trim())} onClick={click(()=>review({digest:digest.trim().toLowerCase()}))}>Preview reply import</button>
      {stage&&<fieldset><legend>{stage.export?"Plaintext request · no discussion excerpts":"Unsigned reply · verify file and request binding"}</legend>
        Session {view.id} · checkpoint {view.head}
        <pre>{stage.export?view.objective:stage.digest}</pre>
        <button onClick={click(stage.export?packet:receive)}>{stage.export?"Export brief":"Import reply"}</button>
        <button onClick={()=>review(null)}>Cancel</button>
      </fieldset>}
    </fieldset>}
  </section>;
}
