import React,{useEffect,useMemo,useRef,useState} from "react";
import {CinemaStage} from "./valley-cinema.jsx";
import {episodes} from "./director.mjs";
import {clock,fresh,homesAt,locate} from "./neighborhood.mjs";
import "./director.css";
const sampleHomes=fresh().homes;

function save(reel){
  const a=document.createElement("a");
  a.href=URL.createObjectURL(new Blob([JSON.stringify({schema:"phimada.fiction.episode.v1",authority:"none",reel},null,2)],{type:"application/json"}));
  a.download="fiction-"+reel.source+"-"+reel.day+".json";
  a.click();
  setTimeout(()=>URL.revokeObjectURL(a.href),1000);
}
export function Director({read}){
  const [snapshot]=useState(read),[follow,aim]=useState(-1);
  const reels=useMemo(()=>episodes(snapshot.raw&&!snapshot.error?snapshot.world:null,follow),[snapshot,follow]);
  const [channel,tune]=useState(0),[index,seek]=useState(0),[playing,play]=useState(false);
  const [visible,watch]=useState(!document.hidden),[full,expand]=useState(false);
  const [sound,mix]=useState(false),[voice,speak]=useState(false),[message,note]=useState("");
  const frame=useRef(null),reel=reels[channel],s=reel.scenes[index],active=playing&&visible;
  // A saved cut may open mid-commute. Sample cuts use fixed stops.
  const w=snapshot.world;
  const moving=reel.source==="Neighborhood"&&s.place!=="Closing"&&
    locate(homesAt(w,s.at)[s.who],s.at,w.seed,w.club.start).moving;
  const hobby=reel.source==="Sample"?sampleHomes[s.who].hobby:homesAt(w,s.at)[s.who].hobby;
  const night=s.at%1440>=1080||s.at%1440<360;
  useEffect(()=>{
    const hide=()=>watch(!document.hidden),resize=()=>expand(document.fullscreenElement===frame.current);
    document.addEventListener("visibilitychange",hide);
    document.addEventListener("fullscreenchange",resize);
    return ()=>{
      document.removeEventListener("visibilitychange",hide);
      document.removeEventListener("fullscreenchange",resize);
    };
  },[]);
  useEffect(()=>{
    if(!active)return;
    const timer=setTimeout(()=>seek((index+1)%reel.scenes.length),Math.max(6000,s.text.length*105));
    return ()=>clearTimeout(timer);
  },[active,index,reel,s]);
  useEffect(()=>{
    if(!active||!voice)return;
    const synth=window.speechSynthesis;
    const local=synth?.getVoices().find(v=>v.localService===true&&/^en\b/i.test(v.lang));
    if(!local){speak(false);note("No local English voice available. Subtitles remain on.");return;}
    const line=new SpeechSynthesisUtterance(s.text);
    line.voice=local;
    line.onerror=()=>{note("Voice unavailable. Subtitles remain on.");speak(false);};
    synth.speak(line);
    return ()=>{line.onerror=null;synth.cancel();};
  },[active,voice,s]);
  useEffect(()=>{
    if(!active||!sound)return;
    let ctx;
    const fail=()=>{mix(false);note("Ambience unavailable.");};
    try{
      ctx=new AudioContext();
      const gain=ctx.createGain();
      gain.gain.value=0;
      gain.gain.linearRampToValueAtTime(.018,ctx.currentTime+1);
      gain.connect(ctx.destination);
      for(const hz of night?[110,165,221]:[146.83,220,293.2]){
        const osc=ctx.createOscillator();
        osc.frequency.value=hz;osc.connect(gain);osc.start();
      }
      ctx.resume().catch(fail);
    }catch{fail();}
    return ()=>ctx?.close();
  },[active,sound,night]);
  const [idle,dim]=useState(false);
  useEffect(()=>{
    if(!full||!active){dim(false);return;}
    let timer;
    function wake(){
      dim(false);
      clearTimeout(timer);
      timer=setTimeout(()=>dim(true),3500);
    }
    const events=["pointermove","pointerdown","keydown","focusin"];
    events.forEach(e=>document.addEventListener(e,wake));
    wake();
    return ()=>{
      clearTimeout(timer);
      events.forEach(e=>document.removeEventListener(e,wake));
    };
  },[full,active]);
  const screen=async()=>{
    try{if(full)await document.exitFullscreen();else await frame.current.requestFullscreen();}
    catch{note("Fullscreen unavailable. Continue in the window.");}
  };
  return <section className="director" data-idle={idle} ref={frame} aria-label="Director Mode">
    <div className="cinema">
      <div className="tv-id">Φ 09　/　FICTION　·　{reel.source}　/　DAY {reel.day}　 {clock(s.at)}</div>
      <div data-still={!active} className="tv-shot" key={channel+"-"+index+"-"+follow}>
        <CinemaStage scene={s} night={night} moving={moving} hobby={hobby}/>
        <div className="tv-caption"><small>{s.card||s.place+"　/　Desk "+(s.who+1)}</small>
          {s.guest!=null?<q>{s.text}</q>:<strong className={s.card==="Daily recap"?"tv-end":""}>{s.text}</strong>}
        </div>
      </div>
      <div className="tv-strip">{index+1} / {reel.scenes.length}　 {reel.title}</div>
    </div>
    <div className="tv-overlay"><div className="tv-tools">
      <button onClick={()=>play(!playing)}>{playing?"Pause episode":"Play episode"}</button>
      <button onClick={()=>seek(0)}>Replay episode</button>
      <button onClick={screen}>{full?"Exit fullscreen":"Fullscreen"}</button>
      <select aria-label="Episode" value={channel} onChange={e=>{seek(0);tune(+e.target.value);}}>
        {reels.map((r,i)=><option key={i} value={i}>{r.source} · Day {r.day} · {clock(r.start)}–{clock(r.end)}</option>)}
      </select>
      <select aria-label="Camera" value={follow} onChange={e=>{seek(0);aim(+e.target.value);}}>
        <option value="-1">Auto camera</option>
        {Array.from({length:12},(_,i)=><option value={i} key={i}>Follow desk {i+1}</option>)}
      </select>
      <select aria-label="Replay event" value={index} onChange={e=>seek(+e.target.value)}>
        {reel.scenes.map((x,i)=><option key={i} value={i}>{i+1} · {clock(x.at)} · {x.card||x.place}</option>)}
      </select>
      <label><input type="checkbox" checked={voice} onChange={()=>{note("");speak(!voice);}}/> Local voice</label>
      <label><input type="checkbox" checked={sound} onChange={()=>{note("");mix(!sound);}}/> Ambience</label>
      <button onClick={()=>save(reel)}>Export episode</button>
    </div>
    <div role="status">{snapshot.error||""} {message}</div></div>
    {!full&&<p>Fiction only · Loops the selected cut. Neighborhood covers up to 24 simulated hours at opening. Sample uses a separate world. Sound plays only during playback.</p>}
  </section>;
}
