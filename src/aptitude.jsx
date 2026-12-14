import React,{useRef,useState,useEffect} from "react";
import {invoke} from "@tauri-apps/api/core";
import exams from "./aptitude.json";
import {candidates,commit,locked} from "./aptitude.mjs";
import {jobs} from "./mission.mjs";

export function BlindReview({desk,readProfile,models,model,close}){
  const [other,choose]=useState(""),[rows,set]=useState(null),[result,reveal]=useState(null);
  const [marks,mark]=useState([Array(4).fill(null),Array(4).fill(null)]);
  const [error,warn]=useState(""),[busy,lock]=useState(false);
  const alive=useRef(true);
  useEffect(()=>{alive.current=true;return ()=>{alive.current=false;};},[]);
  const [question,...criteria]=exams[desk-1];
  async function review(e){
    if(!e.nativeEvent.isTrusted||busy)return;
    lock(true);warn("");
    try{
      const history=await invoke("dream_sessions");
      const pair=await candidates(desk,readProfile(desk),[model,models[other]],history,jobId=>invoke("dream_recover",{jobId}));
      if(!alive.current)return;
      if(!rows){
        if(crypto.getRandomValues(new Uint8Array(1))[0]&1)pair.reverse();
        const saved=locked(pair,localStorage);
        set(pair);reveal(saved);
      }else{
        if(rows.some(r=>!pair.some(p=>JSON.stringify(p)===JSON.stringify(r))))throw Error("Records changed. Reopen the comparison.");
        reveal(commit(rows,marks,localStorage));
      }
    }catch(err){warn(rows?"Unable to seal scores. Check history and local storage before reopening.":String(err));}
    finally{lock(false);}
  }
  return <section className="mission breath" aria-label="Blind scoring">
    <small>APTITUDE　 /　 DESK {desk}　 /　 {jobs[desk-1][0]}</small>
    <h2>{result?"Score comparison":"Blind scoring"}</h2>
    <button disabled={busy} onClick={close}>Return to Aptitude</button>
    <p>{question}</p>
    {!rows?<><p>Compare the latest saved attempt for {model.name} against another installed model. No generation. Existing scores reopen with names visible.</p>
      <select aria-label="Comparison model" disabled={busy} value={other} onChange={e=>choose(e.target.value)}>
        <option value="">Choose second model</option>
        {models.map((m,i)=>m.digest!==model.digest&&<option key={i} value={i}>{m.name}</option>)}
      </select>
      <button disabled={busy||!other} onClick={review}>Read saved pair</button></>:result?
      <><p>One exercise · human assessment · no promotion or mission authorization</p>
        {result.map((r,i)=><article className="shift-budget" key={r.finish}>
          <strong>Response {"AB"[i]} · {r.model} · {r.points} / 8</strong><code>{r.digest}</code>
          <p>Full credit · {r.strengths.join(" · ")||"None"}</p>
          <p>Needs review · {r.gaps.join(" · ")||"None"}</p>
          <small>{r.stats}</small><code>Receipt {r.finish}</code>
        </article>)}
        <details><summary>Private score report</summary><textarea readOnly rows={9} value={JSON.stringify({authority:"none",question,result},null,2)}/></details>
      </>:<>
        <p>Order randomized. Responses are untrusted and may identify themselves. Score each criterion from 0 (missing or wrong) to 2 (fully correct). Partial credit earns 1.</p>
        {rows.map((r,i)=><article key={i} className="shift-budget">
          <strong>Response {"AB"[i]}</strong><pre>{r.text}</pre>
          {criteria.map((c,j)=><label key={c}><select disabled={busy} value={marks[i][j]??""} onChange={e=>{
            const next=structuredClone(marks);next[i][j]=e.target.value===""?null:Number(e.target.value);mark(next);
          }}><option value="">—</option><option>0</option><option>1</option><option>2</option></select>{" "}{c}</label>)}
        </article>)}
        <p>Save the scores for this receipt pair on this device before revealing names. Leaving discards unsaved scores.</p>
        <button className="gold" disabled={busy||marks.flat().includes(null)} onClick={review}>Save scores and reveal</button>
      </>}
    {error&&<p role="alert">{error}</p>}
  </section>;
}
