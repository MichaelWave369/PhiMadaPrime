import React from "react";
import proof from "../integrations/episteme/lean/ft0-formal-replay.json" with {type:"json"};

export function Ft0FormalEvidence({finite}){
  if(finite?.statement_sha256!==proof.statement_sha256||proof.authority!=="none"||
      proof.status!=="LEAN_KERNEL_CHECKED"||!proof.independent_kernel)return null;
  const rows=Object.entries(proof.transitive_axioms);
  return <details>
    <summary>Retained Lean proof replay (FT-0)</summary>
    <p>Four inverse laws checked outside PhiMadaPrime using Lean {proof.release} and replayed by the independent con-leche kernel. This is a retained result, not a run in your desktop app.</p>
    <ul>{rows.map(([name,axioms])=><li key={name}><strong>{name.split(".").at(-1)}</strong> · {axioms.join(", ")||"no axioms"}</li>)}</ul>
    <p>Export SHA-256: <code>{proof.export_sha256}</code></p>
    <p>Scope: base-12 label arithmetic only. No statement about physical dimensions, Atlas fidelity, or empirical evidence. Authority: none.</p>
  </details>;
}
