import React,{useEffect,useRef,useState} from "react";
import {XiFormationBoard} from "./xi-formation.jsx";
import raw from "./fixtures/xi-addressing-v1.json?raw";
import {reviewPinnedAddressing} from "./xi-addressing.mjs";

const labels={
  address_matched:"Address matched",
  exact_duplicate:"Exact duplicate",
  conflicting_source_id:"Conflicting source ID",
  outside_room:"Outside this room",
  unresolved_sender:"Unresolved sender",
  self_echo:"Self echo refused",
  unresolved_address:"Unresolved address",
  other_recipient:"Another recipient",
  unresolved_reply:"Reply parent unresolved"
};
export function XiAddressingRehearsal(){
  const [report,show]=useState(null),[notice,say]=useState(""),[busy,lock]=useState(false);
  const active=useRef(false),pending=useRef(false);
  useEffect(()=>{active.current=true;return()=>{active.current=false;};},[]);
  async function run(e){
    if(!e.nativeEvent.isTrusted||pending.current)return;
    pending.current=true;lock(true);show(null);say("");
    try{
      const verified=await reviewPinnedAddressing(raw);
      if(active.current){show(verified);say("Synthetic address review complete. Nothing was routed.");}
    }catch{
      if(active.current)say("Synthetic fixture could not be verified. No review produced.");
    }finally{pending.current=false;if(active.current)lock(false);}
  }
  return <details>
    <summary>Addressed Seat · synthetic rehearsal</summary>
    <p>Test which invented messages address ΦSeat and which must be held. This does not open a connection or add records to the Permanent Inbox.</p>
    <button type="button" onClick={run} disabled={busy}>Run synthetic address review</button>
    <p role="status">{notice}</p>
    {report&&<>
      <p>{report.body.results.filter(r=>r.status==="address_matched").length} address matches out of {report.body.results.length} observed rows · Posting authority: none</p>
      <p>Review SHA-256 <code>{report.sha256}</code></p>
      <XiFormationBoard key={report.sha256} report={report}/>
      <ol aria-label="Synthetic address outcomes">
        {report.body.results.map(r=><li key={r.row}>
          <details>
            <summary>Row {r.row} · {labels[r.status]}</summary>
            <p>Source #{r.source_id} · {r.room} · sender {r.sender??"not supplied"} · recipient {r.recipient??"not supplied"}</p>
            <p>Display claim: {r.author_claim}. Reply claim: {r.reply_claim??"none"}.
              {r.linked_parent?" Linked to prior row "+r.linked_parent.row+".":""}
              {r.duplicate_of?" Exact replay of row "+r.duplicate_of+".":""}</p>
            <code>{r.sha256}</code>
          </details>
        </li>)}
      </ol>
    </>}
  </details>;
}
