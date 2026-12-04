import React, { useEffect, useRef, useState } from "react";
import { TURN_REPO } from "./autonomous-turn.mjs";
import { ORDERED_LIMIT, orderedViewState, parseOrderedMission } from "./ordered-mission.mjs";

const GITHUB = "https://github.com/" + TURN_REPO;
function Link({href, children}) {
  return <a href={href} target="_blank" rel="noopener noreferrer">{children}</a>;
}
const LABELS = {
  RUN_LINK_OBSERVED: "Run link recorded",
  FENCE_WITHOUT_RUN_LINK: "Fence recorded; original run link missing",
  NO_INDEX_OBSERVED: "No index observed",
  HISTORICAL_MERGE_CORROBORATED: "Historical merge reported by importer",
  UNVERIFIED_RUN_PENDING: "Run pending at observation; merge unverified",
  UNVERIFIED_NO_RUN: "No run evidence; merge unverified",
};

export function OrderedMissionBoard() {
  const [snapshot,setSnapshot] = useState(null);
  const [error,setError] = useState("");
  const [now,setNow] = useState(Date.now);
  const generation = useRef(0);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()),1000);
    return () => { clearInterval(timer); generation.current++; };
  },[]);
  function clear() {
    generation.current++;
    setSnapshot(null);
    setError("");
  }
  async function load(event) {
    const [file] = event.target.files;
    event.target.value = "";
    if (!file) return;
    clear();
    const ticket = generation.current;
    try {
      if (file.size > ORDERED_LIMIT) throw Error();
      const parsed = parseOrderedMission(await file.text());
      if (ticket === generation.current) {
        setNow(Date.now());
        setSnapshot(parsed);
      }
    } catch {
      if (ticket === generation.current) setError("Invalid ordered mission snapshot; previous evidence cleared.");
    }
  }
  const view = snapshot && orderedViewState(snapshot,now);
  const history = snapshot?.schema === "agentora.ordered-mission-history.v1";
  return <section className="one-repo-lane" aria-label="Ordered mission evidence">
    <h3>Living Armada · Ordered missions</h3>
    <p>Read-only, session-local evidence. Imported claims are not authenticated or independently verified by this browser. No dispatch or merge authority.</p>
    <label>Open Agentora ordered mission snapshot <input type="file" accept="application/json,.json" onChange={load}/></label>
    {" "}<button type="button" onClick={clear}>Clear ordered mission</button>
    {error && <p role="alert">{error}</p>}
    {!snapshot ? <p>Import an R1 index or R2 history snapshot from the existing Agentora observer. No mission is currently loaded.</p> : <>
      <article className="mission-card">
        <h4><Link href={GITHUB+"/issues/"+snapshot.issue_number}>Mission #{snapshot.issue_number}</Link> · {history?"Historical report":"Index report"}</h4>
        <p role="status">{view.window} · {view.future?"Observation time is in the future":view.stale?"Stale snapshot":"Recent snapshot"} · unverified import</p>
        <p>Observed <time dateTime={snapshot.observed_utc}>{snapshot.observed_utc}</time>
          {" · deadline "}<time dateTime={snapshot.expires_utc}>{snapshot.expires_utc}</time></p>
        {view.remainingMs !== null && <p>Recorded time remaining: {Math.ceil(view.remainingMs/60000)} min (not a grant).</p>}
        <p>{snapshot.linked_steps} of {snapshot.steps.length} run links reported
          {history && <> · {snapshot.corroborated_merges} of {snapshot.steps.length} historical merges reported</>}</p>
        <p>Scope <code>{snapshot.scope_sha256}</code></p>
        {history && <p>Original grant reference <Link href={GITHUB+"/actions/runs/"+snapshot.grant_run_id}>run {snapshot.grant_run_id}</Link>
          {" · source "}<Link href={GITHUB+"/commit/"+snapshot.control_sha}><code>{snapshot.control_sha}</code></Link></p>}
        <ol>{snapshot.steps.map(row => <li key={row.step}>
          <strong>Step {row.step}: {LABELS[row.index_state]}</strong>
          {row.run_id && <> · <Link href={GITHUB+"/actions/runs/"+row.run_id}>Actions run {row.run_id}</Link></>}
          {history && <p>{LABELS[row.evidence_state]}
            {row.pr_number && <> · <Link href={GITHUB+"/pull/"+row.pr_number}>PR #{row.pr_number}</Link></>}
            {row.tested_sha && <> · tested <Link href={GITHUB+"/commit/"+row.tested_sha}><code>{row.tested_sha}</code></Link></>}
            {row.merge_sha && <> · merge <Link href={GITHUB+"/commit/"+row.merge_sha}><code>{row.merge_sha}</code></Link></>}</p>}
        </li>)}</ol>
        <p>{view.next}</p>
      </article>
    </>}
    <p><Link href="https://github.com/MichaelWave369/PhiMadaPrime/issues/65">Operation Living Armada</Link>
      {" · "}<Link href={GITHUB+"/issues/124"}>Agentora execution initiative</Link></p>
  </section>;
}
