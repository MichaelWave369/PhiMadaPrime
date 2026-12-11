import React,{useRef,useState} from "react";
import {invoke,isTauri} from "@tauri-apps/api/core";
import {isFt0Receipt} from "./episteme-receipt.mjs";
import {EpistemeDiscoveryPanel} from "./episteme-discovery-panel.jsx";
import {Ft0FormalEvidence} from "./episteme-formal.jsx";
import "./episteme.css";

export function EpistemeDesk(){
  const [run,setRun]=useState({phase:"idle"});
  const pending=useRef(false);
  if(!isTauri())return null;
  async function check(){
    if(pending.current||!isTauri())return;
    pending.current=true;
    setRun({phase:"running"});
    try{
      const receipt=await invoke("episteme_ft0");
      if(!isFt0Receipt(receipt))throw Error("unexpected native evidence");
      setRun({phase:"done",receipt});
    }catch{
      setRun({phase:"failed"});
    }finally{pending.current=false;}
  }
  const r=run.receipt;
  return <section className="tt-panel epi-desk" aria-labelledby="epi-title">
    <header className="tt-panel-head"><small>NATIVE RESEARCH · FIRST THEOREM FT-0</small>
      <h3 id="epi-title">ΦEpisteme</h3></header>
    <p>Check that base-12 labels and coordinates convert both ways without collisions. The two fixed domains have 1,728 and 20,736 labels.</p>
    <p className="epi-scope"><strong>This button runs only the finite check.</strong> No Lean process, claim promotion, model calls, process execution, or repository actions.</p>
    <div className="epi-actions"><button type="button" className="tt-primary" onClick={check}
      disabled={run.phase==="running"}>{run.phase==="running"?"Checking…":"Run FT-0 finite check"}</button></div>
    <p role="status">{{
      idle:"Not run in this session.",
      running:"Checking both fixed domains in native Rust.",
      done:"Finite check passed. Lean was not run by this app.",
      failed:"No verified result was produced. The native check failed or returned an unexpected receipt.",
    }[run.phase]}</p>
    {r&&<>
      <ul className="epi-domains">{r.cases.map(c=><li key={c.width}>
        <strong>{c.states.toLocaleString()} labels</strong> · {c.width} coordinates · {c.encode_decode_checks.toLocaleString()} checks in each direction
      </li>)}</ul>
      <p>Statement: {r.statement}</p>
      <dl className="epi-pins"><dt>Statement SHA-256</dt><dd><code>{r.statement_sha256}</code></dd>
        <dt>Mapping SHA-256</dt><dd><code>{r.mapping_sha256}</code></dd></dl>
      <Ft0FormalEvidence finite={r}/>
      <EpistemeDiscoveryPanel receipt={r}/>
      <details><summary>Raw finite evidence (JSON)</summary>
        <pre tabIndex={0}>{JSON.stringify(r,null,2)}</pre></details>
    </>}
    <details>
      <summary>FT-1 · Atlas fidelity audit (offline)</summary>
      <p>Read a checksum-pinned Atlas as data without opening it as a page. The offline tool checks core labels and reports recorded decisions separately from recomputed ones.</p>
      <p><strong>Source alone is not a fidelity result.</strong> Recomputing scores requires a separately pinned rule with exact coefficients, thresholds and rounding. No original Atlas is bundled.</p>
      <code>python -B integrations/episteme/audit_ft1.py ATLAS.html --source-sha256 SOURCE_SHA256</code>
    </details>
    <details>
      <summary>Decision Rule v0.1 · new candidate</summary>
      <p>A separate research rule, not the historical Atlas policy. It assigns symbolic labels at exact cutoffs of 0.10 and 0.40 before rounding.</p>
      <p>Run the offline synthetic replay; it does not need an Atlas or grant authority.</p>
      <code>python -B integrations/episteme/candidate_rule.py</code>
    </details>
    <p>The labels are mathematical coordinates, not evidence of physical dimensions or atlas fidelity. Results stay in this room; the read-only receipt does not grant authority.</p>
  </section>;
}

