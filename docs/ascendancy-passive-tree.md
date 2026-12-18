# ΦAscendancy R06 — Passive Skill Tree

Built on R05 merge `0ec31a2999ca656d6d3881fd37627a40b7008954`. In the private desktop UI: Working Office → Personnel → worker → ΦAscendancy → Passive Skill Tree → Review retained skill evidence.

The v1 graph is a finite, ordered prerequisite DAG: pipeline timing and rates are roots; worker capacity, memory, evidence counting and experimental planning are course-backed; research systems is a cross-branch pathway, not a qualification. The definition validates bounds, IDs, courses, unknown prerequisites and cycles. The graph is rebuilt on request from the versioned definition and validated persistent Academy transcript. No shadow ledger or new persisted progress is created. The current snapshot identifies its evaluation time and transcript head in the result.

## Qualification policy and limits

- Evidence is scoped to worksheet exercises only. The graph cannot authorize missions, promote a worker, certify a profession or award experience/ANC. No skill selection, permanent spending, foreground execution, storage write or native IPC is provided.
- The active loadout plan's exact name/digest and current personnel profile must match the recorded exercise. The operator must explicitly refresh the existing inventory to see a compatible advertised local tag. This is not independently authenticated model bytes, continuous monitoring or a live hardware check.
- Current worksheet credit requires the last retained baseline attempt in transcript order for a distinct numbered set to be exact, with a retained operator milestone that has not been corrected, and a positive, non-future admission receipt timestamp within the prospective 90-day window. Older records are retained; missing or implausible times cannot qualify. Repetition at another stage cannot reuse the same numbered set as fresh credit. Guided or merely exact exercises are not qualification. Milestones are local transcript records, not cryptographically authenticated independent review.
- A node is locked if any prerequisite lacks worksheet verification. With prerequisites satisfied, two distinct qualifying sets verify that **worksheet scope only**, one is provisional, prior approvals that no longer qualify call for requalification, and current attempts or a retained course plan show in training. Other nodes are available; v1 understands retired nodes but retires none. The cross-branch pathway has no qualification evidence rule. Evidence remains discoverable even when a node is locked.
- Model swaps, profile changes, withdrawn milestones, expiration and corrupt evidence never erase the old transcript. Switching the active pin does not copy any competence. This screen does not update or export files, change staffing, run inference, contact a provider, or modify Guardian. Private bundles only.

## Verification

Run `npm test`, build the desktop frontend, and use `OFFICE_CHROMIUM=/path/to/chromium node scripts/ascendancy-smoke.mjs`. Browser coverage uses mock native IPC and an empty transcript; the new read-only view shows an unmet prerequisite without writing storage or making a native call. Separate deterministic Node fixtures construct and replay full Academy receipts, including repeated sets, guided practice, model drift, timestamps, withdrawal, a newer incorrect answer and corruption. Build Pages separately and scan for the private view and schema sentinel. No Windows WebView or live Ollama qualification is implied.

Next rung: R07 experience ledger. Derive eligibility from retained attributable events using idempotent event IDs, distinct from this snapshot and ANC. No XP should accrue merely from opening this panel.
