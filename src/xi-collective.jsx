import React,{useEffect,useRef,useState} from "react";
import fixture from "./fixtures/xi-addressing-v1.json?raw";
import {PLAN_KEY,modes} from "./xi-formation.mjs";
import {COLLECTIVE_KEY,appendXiCollective,collectivePlans,collectiveView,formats,positions,previewXiCollective,readXiCollective} from "./xi-collective.mjs";

const literal={whiteSpace:"pre-wrap",overflowWrap:"anywhere"};
const pinStyle={overflowWrap:"anywhere"};
const humanStatus=p=>p.availability==="not_connected"?"External · not connected":p.availability==="manual_only"?"Human slot":
  p.availability==="observed_match_not_admitted"?"Metadata only · not admitted":"No verified current model match";

function Evidence({notes,dissent,missing}){
  return <>
    <p>{missing.length?"Partial · no note for "+missing.join(", "):"Every slot has an operator note. This is not unanimous agreement."}</p>
    <p>{dissent.length} cited dissent {dissent.length===1?"note":"notes"}</p>
    <ol aria-label="Exact cited operator notes">{notes.map(n=><li key={n.sha256}>
      <strong>{n.record.input.slot} · {positions[n.record.input.position]}</strong>
      <pre style={literal}>{n.record.input.text}</pre><code style={pinStyle}>{n.sha256}</code>
    </li>)}</ol>
  </>;
}

export function XiCollectiveVoice(){
  const [data,show]=useState(null),[pin,select]=useState(""),[slot,setSlot]=useState("");
  const [position,setPosition]=useState("proposal"),[format,setFormat]=useState("synthesis");
  const [note,writeNote]=useState(""),[draft,writeDraft]=useState(""),[disposition,decide]=useState("retain_for_local_review");
  const [preview,review]=useState(null),[notice,say]=useState(""),[busy,setBusy]=useState(false);
  const alive=useRef(false),pending=useRef(false);
  useEffect(()=>{alive.current=true;return()=>{alive.current=false;};},[]);
  const run=fn=>async e=>{
    if(!e.nativeEvent.isTrusted||pending.current)return;
    pending.current=true;setBusy(true);say("");
    try{await fn();}catch(err){if(alive.current){review(null);say(String(err));}}
    finally{pending.current=false;if(alive.current)setBusy(false);}
  };
  const change=fn=>{fn();review(null);say("");};
  async function load(message="Collective history verified.",preserve=false){
    const plansRaw=localStorage.getItem(PLAN_KEY),raw=localStorage.getItem(COLLECTIVE_KEY);
    const all=await readXiCollective(raw,plansRaw,fixture);
    if(alive.current){
      show({...all,plansRaw,raw});review(null);writeNote("");writeDraft("");
      if(!preserve||!collectivePlans(all.plans).some(x=>x.plan.sha256===pin)){select("");setSlot("");}
      say(message);
    }
  }
  async function prepare(input){
    review(null);
    const event=await previewXiCollective({raw:data.raw,plansRaw:data.plansRaw,fixture,pin,input});
    if(alive.current)review(event);
  }
  async function save(){
    if(!navigator.locks)throw Error("Exclusive collective storage unavailable.");
    await navigator.locks.request(COLLECTIVE_KEY,async()=>{
      await appendXiCollective({store:localStorage,raw:data.raw,plansRaw:data.plansRaw,fixture,preview,active:()=>alive.current});
      if(alive.current)await load("Collective event saved locally. Nothing was sent.",true);
    });
  }
  const formations=data?collectivePlans(data.plans):[];
  const v=data&&pin?collectiveView(data.plans,data.rows,pin):null;
  const reviewTarget=preview?.record.kind==="review"?v.candidate:null;
  return <details>
    <summary>Collective Voice · synthetic workshop</summary>
    <p>Record separate operator notes, then write and review an exact draft. Slots provide context, not authorship. No participant runs, votes or receives a message.</p>
    <fieldset disabled={busy}>
      <button type="button" onClick={run(()=>load())}>Read collective history</button>
      {data&&!formations.length&&<p>Seal a team, executive or full-office formation with at least two slots first.</p>}
      {formations.length>0&&<label>Collective formation<select value={pin} onChange={e=>change(()=>{
        select(e.target.value);setSlot("");writeNote("");writeDraft("");
      })}>
        <option value="">Choose a sealed formation</option>
        {formations.map(({plan})=><option key={plan.sha256} value={plan.sha256}>{modes[plan.body.mode]} · row {plan.body.source.row} · {plan.sha256.slice(0,12)}</option>)}
      </select></label>}
      {v&&<>
        <label>Operator note slot<select value={slot} onChange={e=>change(()=>{setSlot(e.target.value);writeNote("");})}>
          <option value="">Choose a slot</option>
          {v.slots.map(p=><option key={p.id} value={p.id}>{p.id} · {p.name} · {humanStatus(p)}</option>)}
        </select></label>
        <label>Operator note position<select value={position} onChange={e=>change(()=>setPosition(e.target.value))}>
          {Object.entries(positions).map(([key,name])=><option key={key} value={key}>{name}</option>)}
        </select></label>
        <label>Operator note text<textarea maxLength={4096} value={note} onChange={e=>change(()=>writeNote(e.target.value))}/></label>
        <button type="button" disabled={!slot||!note.trim()} onClick={run(()=>prepare({kind:"contribution",slot,position,text:note}))}>Preview operator note</button>
        <Evidence notes={v.notes} dissent={v.dissent} missing={v.missing}/>
        {v.notes.length>0&&<>
          <label>Collective draft format<select value={format} onChange={e=>change(()=>setFormat(e.target.value))}>
            {Object.entries(formats).map(([key,name])=><option key={key} value={key}>{name}</option>)}
          </select></label>
          <label>Collective draft text<textarea maxLength={4096} value={draft} onChange={e=>change(()=>writeDraft(e.target.value))}/></label>
          <button type="button" disabled={!draft.trim()} onClick={run(()=>prepare({kind:"candidate",format,refs:v.refs,text:draft}))}>Preview collective draft</button>
        </>}
        {v.candidate&&<section aria-label="Current collective draft">
          <p>{formats[v.candidate.record.input.format]} · <code style={pinStyle}>{v.candidate.sha256}</code></p>
          <pre style={literal}>{v.candidate.record.input.text}</pre>
          {v.stale?<p>Contributions changed. This draft is historical and cannot be reviewed again.</p>:
            v.review?<p>Local review retained: {v.review.record.input.disposition==="return_for_revision"?"Return for revision":"Retain for local review"}. No authority.</p>:<>
              <label>Local review decision<select value={disposition} onChange={e=>change(()=>decide(e.target.value))}>
                <option value="retain_for_local_review">Retain for local review</option>
                <option value="return_for_revision">Return for revision</option>
              </select></label>
              <button type="button" onClick={run(()=>prepare({kind:"review",candidate:v.candidate.sha256,disposition}))}>Preview exact local review</button>
            </>}
        </section>}
        {preview&&<section aria-label="Exact collective event preview">
          <p>Operator-authored · synthetic · local only</p>
          <p>Source row {preview.record.source.row} · formation <code style={pinStyle}>{pin}</code></p>
          {preview.record.kind==="contribution"?<p>{preview.record.input.slot} · {positions[preview.record.input.position]}</p>:null}
          {reviewTarget&&<p>Exact draft <code style={pinStyle}>{reviewTarget.sha256}</code> · {disposition==="return_for_revision"?"Return for revision":"Retain for local review"}</p>}
          <pre style={literal}>{reviewTarget?.record.input.text??preview.record.input.text}</pre>
          {preview.record.kind!=="contribution"&&<Evidence notes={v.notes} dissent={v.dissent} missing={v.missing}/>}
          <button type="button" onClick={run(save)}>Save collective event locally</button>
        </section>}
      </>}
    </fieldset>
    {v?.history.length>0&&<ol aria-label="Verified collective history">{v.history.map(x=><li key={x.sha256}>
      <details><summary>{x.record.kind} · {x.sha256.slice(0,12)} · operator record</summary>
        <pre style={literal}>{JSON.stringify(x,null,2)}</pre>
      </details>
    </li>)}</ol>}
    <p role="status">{notice}</p>
  </details>;
}
