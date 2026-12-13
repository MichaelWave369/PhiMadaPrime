import React,{useState} from "react";
import {DeskAssignment} from "./desk-inbox.jsx";
import {RunHistory} from "./worktree.jsx";
import {allDesks,transmit} from "./tinkerer.mjs";
import "./tinkerer.css";

const jokes=[
  "The Infinite Stinkerer has another small idea. Someone reserve the conference room through Thursday.",
  "Twelve desks, 32 gigs of RAM. Who left a browser tab open?",
  "Management asked for a quick fix. We now have a Department of Quick Fixes."
];
export function Tinkerer({radio,setRadio,profiles,working,inbox,onBrief,onTable,desktop}){
  const {online,log,humor}=radio;
  const patch=changes=>setRadio(old=>({...old,...changes}));
  const [to,target]=useState([1]),[draft,write]=useState("");
  const [sequence,advance]=useState(0);
  const desk=to.length===1?to[0]:null,worker=profiles[desk-1];
  const ready=online&&!!to.length&&!!draft.trim();
  const tasks=working&&!inbox.busy&&!inbox.error?inbox.tasks.filter(t=>to.includes(t.desk)&&t.stage!=="archived"):[];
  function send(e){
    if(!e.nativeEvent.isTrusted||!ready)return;
    patch({log:transmit(log,online,to,draft,Date.now())});
    write("");
  }
  return <section className="crt" aria-label="Executive terminal">
    <div className="crt-screen" data-lit={online}>
      <div className="crt-line"><strong>Φ / HUMAN API</strong><span>{desktop?"Desktop":"Web preview"} · {working?"Working Office":"Read only"}</span></div>
      <h3>THE INFINITE TINKERER</h3>
      <div className="crt-line"><b>● OPERATOR {online?"ONLINE":"OFFLINE"}</b>
        <button type="button" onClick={()=>patch({online:!online})}>{online?"Go offline":"Go online"}</button></div>
      <p>Presence is local to this window. It grants no permissions.</p>
      {online&&log.length>0&&<div role="status">Latest transmission → {log[0].desks.join(", ")}<p>{log[0].text}</p></div>}
      <label><input type="checkbox" checked={humor} onChange={e=>patch({humor:e.target.checked})}/> Office humor</label>
      {humor&&<p>Fictional chatter · {jokes[(log.length+(online?1:0))%jokes.length]}</p>}
    </div>
    <div className="crt-grid">
      <div>
        <div className="crt-line"><strong>Recipients · {to.length}</strong>
          <button type="button" onClick={()=>target(to.length===12?[]:allDesks)}>{to.length===12?"Clear selection":"Entire office"}</button></div>
        <div className="crt-desks">{profiles.map(({name},i)=><button key={i} type="button" aria-pressed={to.includes(i+1)}
          onClick={()=>target(to.includes(i+1)?to.filter(n=>n!==i+1):[...to,i+1])}>{i+1} · {name}</button>)}</div>
        <label>Transmission or mission brief
          <textarea rows={3} maxLength={1200} value={draft} onChange={e=>write(e.target.value)}/></label>
        <button type="button" disabled={!ready} onClick={send}>Transmit to cards</button>
        <p>Local only. The last 24 messages appear on addressed worker cards until reload. No model receives them automatically.</p>
        <details><summary>Transmission history · {log.length}</summary>
          {log.map((m,i)=><p key={i}>{new Date(m.at).toLocaleTimeString()} → {m.desks.join(", ")}<br/>{m.text}</p>)}
          <button type="button" onClick={()=>patch({log:[]})}>Clear card messages</button>
        </details>
      </div>
      <div>
        <strong>Mission control</strong>
        <p>Go online in Working Office and select one desk to file a task or stage a conversation. Sending and approval remain separate.</p>
        {desktop&&<button type="button" onClick={e=>{if(e.nativeEvent.isTrusted)onTable();}}>Visit Round Table</button>}
        {working&&online&&worker&&<>
          <h4>{worker.name} · {worker.role}</h4>
          <button type="button" disabled={!ready||inbox.busy} onClick={e=>{
            if(e.nativeEvent.isTrusted)onBrief({idea:draft,desk:String(desk).padStart(2,"0"),worker:worker.name,role:worker.role});
          }}>Stage in Dream Desk</button>
          <DeskAssignment key={desk+"-"+sequence} inbox={inbox} number={desk} worker={worker} brief={draft} changed={false} onClose={()=>{advance(n=>n+1);write("");}}/>
        </>}
        <h4>Review &amp; authorization</h4>
        {working?<><p>Selected open tasks · {inbox.busy||inbox.error?"Unavailable":tasks.length}. Open a task for review. A review grants no execution rights.</p>
          {tasks.map(t=><div key={t.id}>
            <button type="button" onClick={()=>inbox.open(t.desk,t.id)}>Desk {t.desk} · {t.stage} · {t.id.slice(0,8)}</button>
            {t.history.filter(h=>h.change.kind==="reviewed").map(({change:c},i)=><p key={i}>Review · {c.decision} · {c.roundHead}</p>)}
          </div>)}
          <p>All desks · recheck prior private-copy confirmations. Each new run requires fresh approval.</p>
          <RunHistory/>
        </>:<p>Enable Working Office to inspect saved evidence.</p>}
      </div>
    </div>
  </section>;
}
