import React,{useState} from "react";
import {acceptFt0Review,buildFt0ReviewPacket,retainedFt0Questions,retainedFt0Stage} from "./episteme-discovery.mjs";

export function EpistemeDiscoveryPanel({receipt}){
  const [pasted,setPasted]=useState("");
  const [outcome,setOutcome]=useState(null);
  const packet=JSON.stringify(buildFt0ReviewPacket(receipt),null,2);
  return <details className="epi-discovery">
    <summary>PhiDiscovery offline review</summary>
    <p>Copy this packet into a UTF-8 JSON file. PhiMadaPrime does not launch the reviewer or send the packet.</p>
    <label htmlFor="epi-review-packet">FT-0 review packet (read only)</label>
    <textarea id="epi-review-packet" readOnly rows={7} value={packet} spellCheck={false}/>
    <p>From the PhiMadaPrime checkout, run the offline reviewer yourself:</p>
    <code>python -B integrations/episteme/review_ft0.py ft0-packet.json</code>
    <p>Paste the reviewer's exact output below. Only the pinned FT-0 report is recognized; matching it does not prove who ran it.</p>
    <label htmlFor="epi-review-result">PhiDiscovery output (JSON)</label>
    <textarea id="epi-review-result" rows={5} maxLength={8192} value={pasted} spellCheck={false}
      onChange={event=>{setPasted(event.target.value);setOutcome(null);}}/>
    <button type="button" className="tt-primary" disabled={!pasted.trim()} onClick={()=>setOutcome(acceptFt0Review(pasted))}>
      Compare review output
    </button>
    {outcome!==null&&<p role="status">{outcome?
      "Matches the pinned offline review. This is a question plan, not approval.":
      "Review not accepted. Paste the exact pinned reviewer output without editing it."}</p>}
    {outcome&&<>
      <p>PhiDiscovery stage: <strong>{retainedFt0Stage().replaceAll("_"," ")}</strong> (synthetic fixture; no eligible empirical support).</p>
      <ul>{retainedFt0Questions().map(q=><li key={q}>{q}</li>)}</ul>
    </>}
  </details>;
}
