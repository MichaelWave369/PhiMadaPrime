import React,{useEffect,useRef,useState} from "react";
import addressRaw from "./fixtures/xi-addressing-v1.json?raw";
import registryRaw from "./fixtures/xi-identity-registry-v1.json?raw";
import traceRaw from "./fixtures/xi-identity-trace-v1.json?raw";
import {replayXiIdentity} from "./xi-identity.mjs";

const labels={verified_fixture_provenance:"Verified synthetic provenance",replayed_claim:"Duplicate claim refused",
  untrusted_key:"Unregistered key refused",invalid_signature:"Changed signature binding refused",outside_fixture_window:"Outside fixture window",
  revoked_key:"Revoked key refused",stale_registry_generation:"Old registry generation refused",wrong_scope:"Wrong scope refused",
  wrong_audience:"Wrong audience refused",mapping_unconfirmed:"Identity or source mapping unconfirmed",malformed:"Invalid claim shape"};
export function XiIdentityRehearsal(){
  const [report,show]=useState(null),[notice,say]=useState(""),[busy,lock]=useState(false);
  const alive=useRef(false),pending=useRef(false);
  useEffect(()=>{alive.current=true;return()=>{alive.current=false;};},[]);
  async function run(e){
    if(!e.nativeEvent.isTrusted||pending.current)return;
    pending.current=true;lock(true);show(null);say("");
    try{
      const proof=await replayXiIdentity({registryRaw,traceRaw,addressRaw});
      if(alive.current){show(proof);say("Synthetic identity replay complete. No live identity was established.");}
    }catch{
      if(alive.current)say("Synthetic identity replay refused. The pinned evidence or Ed25519 verifier could not be confirmed.");
    }finally{pending.current=false;if(alive.current)lock(false);}
  }
  return <details>
    <summary>Cross-ecosystem identity · synthetic only</summary>
    <p>Check signed fixture claims against a pinned test registry and exact XI02 source mapping. This does not enroll a key, identify a real person, or grant any authority.</p>
    <button type="button" disabled={busy} onClick={run}>Run synthetic identity replay</button>
    {report&&<>
      <ol aria-label="Synthetic identity outcomes">{report.body.outcomes.map(x=><li key={x.row}>
        <span>Claim {x.row} · {labels[x.status]}</span>
        <details><summary>Witness SHA-256</summary><code style={{overflowWrap:"anywhere"}}>{x.sha256}</code></details>
      </li>)}</ol>
      <p>Authority: none. Live identity: unverified. Nothing was sent.</p>
      <details><summary>Replay evidence pins</summary>
        {[["Trust anchor",report.body.trust_anchor_sha256],["Registry",report.body.registry_sha256],
          ["Trace",report.body.trace_sha256],["Address review",report.body.address_review_sha256],
          ["Report",report.sha256]].map(([title,value])=><p key={title}>{title}: <code style={{overflowWrap:"anywhere"}}>{value}</code></p>)}
      </details>
    </>}
    <p role="status">{notice}</p>
  </details>;
}
