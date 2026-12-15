import React,{useState,useRef,useEffect} from "react";
import {invoke} from "@tauri-apps/api/core";
import {preview,propose,apply,rosterKey} from "./staffing.mjs";
import {jobs} from "./mission.mjs";

function Pin({label,pin,basis}){
  return <div>{label}<b>{pin?.name??"Unassigned"}</b><code>{pin?.digest}</code>{basis&&<small>{basis}</small>}</div>;
}

export function Staffing({readProfile,close}){
  const [plan,set]=useState(null),[busy,wait]=useState(false),[notice,say]=useState("");
  const active=useRef(true);
  useEffect(()=>{active.current=true;return ()=>{active.current=false;};},[]);
  const run=action=>async e=>{
    if(!e.nativeEvent.isTrusted||busy)return;
    wait(true);say("Checking local metadata and saved evidence…");
    try{await action({store:localStorage,invoke,readProfile});}
    catch(err){set(null);say(String(err));}
    finally{wait(false);}
  };
  const load=options=>run(async env=>{
    const result=await preview(env,options);
    set(result);say(result.models.length+" compatible models · "+(result.inventory.length-result.models.length)+" unconfirmed · no changes saved");
  });
  const save=run(async env=>{
    await navigator.locks.request(rosterKey,()=>apply(env,plan,()=>active.current));
    set(null);say("Roster saved on this PC. Preview staffing to review or roll back.");
  });
  function update(patch){set(propose(plan,{...plan.options,...patch}));}
  const undo=plan?.options.rollback;
  return <section className="mission breath" aria-label="Auto-Assign Brain Models">
    <button disabled={busy} onClick={close}>Back to tasks</button>
    <h2>Auto-Assign Brain Models</h2>
    <p>Dream Desk defaults for desk briefs only. Right Fit needs 6/8, a two-point lead and credit on every criterion. First Breath does not count. No generation, loading or dispatch.</p>
    <button disabled={busy} onClick={load({})}>Preview staffing</button>
    {plan?.saved.previous&&!undo&&<button disabled={busy} onClick={load({rollback:true})}>Preview rollback</button>}
    <p role="status">{notice}</p>
    {plan&&<>
      {undo?<strong>Restore all twelve assignments and locks from the last snapshot.</strong>:
        <label><input type="checkbox" disabled={busy} checked={!!plan.options.defaults} onChange={e=>update({defaults:e.target.checked})}/> Provisional defaults · Untested</label>}
      {plan.desks.map(({next,reason,order},i)=>{
        const edits=plan.options.edits??{};
        const change=edit=>update({edits:{...edits,[i]:edit}});
        return <article key={i} className="shift-budget">
          <small>Desk {i+1} · {plan.profiles[i].name} · {jobs[i][0]}</small>
          <div className="breath-checks"><Pin label="Current" {...plan.saved.current[i]}/><Pin label="Proposed" {...next}/></div>
          <strong>{reason}</strong>
          {undo?<p>{next.locked?"Locked":"Unlocked"}</p>:<>
            <label><input type="checkbox" disabled={busy} checked={next.locked} onChange={e=>change({locked:e.target.checked})}/> Lock desk {i+1}</label>
            <select aria-label={"Override desk "+(i+1)} disabled={busy||next.locked}
              value={edits[i]?.clear?"clear":edits[i]?.override?.name??""}
              onChange={e=>change({locked:false,clear:e.target.value==="clear",override:plan.models.find(m=>m.name===e.target.value)})}>
              <option value="">Automatic</option><option value="clear">Unassign</option>
              {plan.models.map(m=><option key={m.name}>{m.name}</option>)}
            </select>
            <details><summary>Aptitude evidence and provisional order</summary>
              <p>{order.join(" → ")}</p>
              {!plan.evidence[i].length&&"No paired Aptitude history for eligible models."}
              {plan.evidence[i].map((r,j)=><div key={j}>{r.models.map(m=>m.name).join(" vs ")} · {r.reason}
                {r.scores?.map(s=><p key={s.finish}>{s.model} · {s.points}/8 · {s.criteria.map(c=>c.points).join(" / ")}
                  <code>Model {s.digest}</code><code>Receipt {s.finish}</code></p>)}
              </div>)}
            </details>
          </>}
        </article>;
      })}
      <button disabled={busy} className="gold" onClick={save}>{undo?"Roll back roster":"Apply roster"}</button>
    </>}
  </section>;
}
