import {LivingIntelligence} from "./living-intelligence.jsx";
import React,{useState} from "react";
import {socialView,voices} from "./pub.mjs";
import {clock,advance} from "./neighborhood.mjs";
import {AgentFigure} from "./office-team.jsx";
import "./pub.css";

const bond=n=>n>=3?"Friends":n===2?"Regulars":"Acquaintances";
export function Pub({working,world,set,minute,index,choose,profiles,replay,run}){
  const {club,seed}=world,s=club.settings;
  const [forget,ask]=useState(false);
  const {counts,talks}=socialView(club,minute,index,seed);
  const name=i=>profiles[i].name;
  const patch=change=>set(w=>({...w,club:{...w.club,settings:{...w.club.settings,...change}}}));
  const next=1155-minute%1440;
  function exportLog(){
    const data={schema:"phimada.fiction.pub.v1",authority:"none",minute,resident:index+1,
      meetings:talks.map(({at,j,lines})=>({at,partner:j+1,lines:lines.map(({who,text})=>({desk:who+1,text}))}))};
    const url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:"application/json"}));
    const link=document.createElement("a");
    link.href=url;link.download="fictional-pub-"+(index+1)+".json";link.click();
    setTimeout(()=>URL.revokeObjectURL(url),1000);
  }
  function visit(){
    run(false);
    const delta=next>0&&minute+next-15>=club.start?next:next+1440;
    set(w=>advance(w,delta));
  }
  return <section className="pub" aria-label="The Stack Overflow">
    <header>
      <small>Φ WORLD  /  FICTIONAL SOCIAL MEMORY</small>
      <h3>The Stack Overflow</h3>
      <p>Six tables · 19:15 / 19:40 / 20:05 · Scripted history</p>
      <button disabled={replay} onClick={visit}>Next pub night</button>
    </header>
    {working&&!replay?<LivingIntelligence key={index} index={index} profile={profiles[index]} settings={s}/>:<p>Local voices require desktop Working Office outside replay.</p>}
    <div className="pub-body">
      <div>
        <label>Resident <select value={index} onChange={e=>choose(+e.target.value)}>
          {profiles.map(({name},i)=><option key={i} value={i}>{i+1} · {name}</option>)}
        </select></label>
        <h4>Seven days with {name(index)}</h4>
        {!talks.length&&<p>No meetings yet. Advance to pub night with at least one round enabled.</p>}
        {counts.map((n,j)=>n>0&&<button key={j} onClick={()=>choose(j)}>{name(j)} · {bond(n)} ({n})</button>)}
        <p>One meeting makes an acquaintance, two make regulars and three make friends. Counts roll off after seven days.</p>
        <button onClick={exportLog} disabled={!talks.length}>Export fictional log · desk numbers only</button>
        <fieldset disabled={replay}>
          <legend>Future conversations</legend>
          <label>Voice for {name(index)} <select value={s.voices[index]} onChange={e=>patch({voices:s.voices.map((v,i)=>i===index?+e.target.value:v)})}>
            {voices.map((v,i)=><option key={v} value={i}>{v}</option>)}
          </select></label>
          <label>Rounds per night <select value={s.frequency} onChange={e=>patch({frequency:+e.target.value})}>
            {[0,1,2,3].map(n=><option key={n} value={n}>{n||"Silent"}</option>)}
          </select></label>
          <label>Humor <select value={s.humor} onChange={e=>patch({humor:+e.target.value})}>
            {["Off","Light","Infinite Stinkerer"].map((v,i)=><option key={v} value={i}>{v}</option>)}
          </select></label>
          <label>Words per table <select value={s.words} onChange={e=>patch({words:+e.target.value})}>
            {[32,64,96].map(n=><option key={n}>{n}</option>)}
          </select></label>
          <p>Scripted rounds use zero inference tokens.</p>
          <button onClick={()=>{run(false);ask(true);}}>Forget social history</button>
          {forget&&<div>Erase all tables and friendships, including replay?
            <button onClick={()=>{set(w=>({...w,club:{...w.club,history:[]}}));ask(false);}}>Confirm forget</button>
            <button onClick={()=>ask(false)}>Keep history</button></div>}
        </fieldset>
      </div>
      <div className="pub-log" tabIndex={0} aria-label="Fictional conversations">
        {!talks.length&&<p>Tables open at 19:15. The jukebox is warming up.</p>}
        {talks.map(({at,j,lines})=><article key={at}>
          <small>DAY {1+Math.floor(at/1440)} · {clock(at)} · {name(index)} &amp; {name(j)}</small>
          {lines.map(({who,text},k)=><div className="pub-line" key={k}>
            <div><AgentFigure index={who}/></div><p><strong>{name(who)}</strong><br/>{text}</p>
          </div>)}
        </article>)}
      </div>
    </div>
  </section>;
}
