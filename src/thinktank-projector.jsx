import React,{useId,useLayoutEffect,useMemo,useRef} from "react";
import {films,vectors} from "./thinktank-optics.mjs";

const phosphors=["#6cfbd9","#ffd783","#6eaebb","#d794dd"];

// Draw into four persistent paths. No React render loop, timers or work
// on hidden tabs, offscreen instruments or a paused or reduced-motion display.
export function Tube({film,still,time}){
  const id=useId(),lines=useRef(null);
  const initial=useMemo(()=>vectors(film,0),[film]);
  useLayoutEffect(()=>{
    const group=lines.current,paths=group.children;
    const reduced=window.matchMedia("(prefers-reduced-motion: reduce)");
    let frame,last,visible=false;
    function paint(){
      vectors(film,time.current).forEach((d,i)=>paths[i].setAttribute("d",d));
    }
    function tick(now){
      if(now-last>=1000/24){
        time.current+=Math.min(now-last,100)/1000;
        last=now;
        paint();
      }
      frame=requestAnimationFrame(tick);
    }
    function refresh(){
      cancelAnimationFrame(frame);
      if(visible&&!still&&!document.hidden&&!reduced.matches){
        last=performance.now();
        frame=requestAnimationFrame(tick);
      }
    }
    paint();
    const observer=new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;refresh();});
    observer.observe(group);
    reduced.addEventListener("change",refresh);
    document.addEventListener("visibilitychange",refresh);
    return ()=>{
      visible=false;
      cancelAnimationFrame(frame);
      observer.disconnect();
      reduced.removeEventListener("change",refresh);
      document.removeEventListener("visibilitychange",refresh);
    };
  },[film,still,time]);
  return <svg className="tt-tube" aria-hidden="true" viewBox="-150 -55 300 110">
    <defs>
      <radialGradient id={id}><stop stopColor="#1f544e"/><stop offset="1" stopColor="#0d222a"/></radialGradient>
      <pattern id={id+"-grid"} width="12" height="12" patternUnits="userSpaceOnUse">
        <path d="M0 12V0H12" fill="none" stroke="#88eace" strokeWidth=".55" opacity=".34"/>
        <path d="M0 4h12M0 8h12" stroke="#001d24" opacity=".36" strokeWidth=".7"/>
      </pattern>
    </defs>
    <rect x="-150" y="-55" width="300" height="110" fill={`url(#${id})`} rx="9"/>
    <rect x="-150" y="-55" width="300" height="110" fill={`url(#${id}-grid)`} rx="9"/>
    <path d="M-142-39v-8h11m262 0h11v8M-142 39v8h11m262 0h11v-8" fill="none" stroke="#8eead2" strokeWidth="1.3" opacity=".7"/>
    <g ref={lines} fill="none" strokeLinejoin="round" strokeLinecap="round">
      {phosphors.map((ink,i)=><path key={ink} stroke={ink} strokeWidth={[1.55,1.9,1,1.3][i]} d={initial[i]}/>)}
    </g>
    <path d="M-147-4V-45Q-147-53-135-53H95Q-55-45-147-4" fill="#effffd" opacity=".07"/>
  </svg>;
}

export function Projector({film,setFilm,paused,setPaused,time,onClose}){
  const ref=useRef(null);
  useLayoutEffect(()=>{
    const node=ref.current,opener=document.activeElement;
    node.showModal();
    return ()=>{node.close();if(opener?.isConnected)opener.focus({preventScroll:true});};
  },[]);
  return <dialog ref={ref} className="tt-projector" aria-label="ThinkTank projector" onCancel={onClose}>
    <header><h3>Φ <span>ThinkTank</span> · Projector</h3>
      <button type="button" onClick={onClose}>Close projector</button>
    </header>
    <Tube {...{film,time,still:paused}}/>
    <div className="tt-switches">
      {films.map((name,i)=><button key={name} type="button" aria-pressed={i===film} onClick={()=>setFilm(i)}>
        {name}</button>)}
      <button type="button" onClick={()=>setPaused(!paused)}>{paused?"Resume animation":"Pause animation"}</button>
    </div>
    <p>Decorative animation · The selected pattern stays on the room screen.</p>
  </dialog>;
}
