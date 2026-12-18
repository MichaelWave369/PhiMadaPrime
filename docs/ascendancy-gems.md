# ΦAscendancy R05 — Gem Workbench

R05 follows merged character/loadout foundation #157 (`626b8f859b0404ecb4892087982486800fe07eb6`). In the installed desktop UI the entry is Working Office → Personnel → worker → ΦAscendancy → Gem Workbench. This is a **local, unsaved composition preview**. It does not alter either loadout, an Academy record, staffing, qualification, an existing job, or Guardian policy.

## Composition v1

Select one declarative active gem (theorem outline, numerical simulation plan, or evidence review plan) and up to three distinct supports. Each registered gem has explicit input/output types, stage cost, dependencies and advisory permission requirements. A validator preserves the active output type. Bounds checking is a numerical-plan-specific alternative to the general schema check; these two compete for the same stage. Independent review requires a validator and preserves the type; the replay-record stage changes the declared output type and goes last. Canonical stage order does not depend on selection order. Unknown IDs, duplicates, unsupported pairings, same-stage conflicts, missing prerequisites and stage-budget excess are refused.

No data is passed through this chain. A schema match is not a correctness proof. The stage budget is a structural limit (at most four), not a device limit or reservation. Runtime memory is unknown. “Independent review” and “Replay record” are descriptions of proposed stages, not proof that a reviewer ran or a record was saved. There is no dispatcher, tool URI, runnable payload, model load, provider call, IPC, external network call, storage write, proof claim, or new authority in the workbench. Do not promote the preview to an executable mission without a separately designed and approved boundary.

## Verification

- `npm test` includes an exhaustive pass through the built-in support subsets and four stage budgets, typed-flow checks, and fail-closed fixtures.
- Build the private frontend, then run `OFFICE_CHROMIUM=/path/to/chromium node scripts/ascendancy-smoke.mjs`. Verify the chain, refusal cases, invalidated preview, and unchanged local storage/native IPC. This uses mock native transport.
- Build Pages separately and check the workbench and schema strings are absent from compiled JS. Real Windows WebView remains a separate acceptance gate.
- Next rung: versioned passive prerequisite graph with references to retained Academy evidence, independent of this preview and existing authorization.
