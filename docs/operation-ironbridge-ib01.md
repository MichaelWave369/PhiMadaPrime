# Operation IronBridge — IB01 offline planning core

**Status:** Local implementation candidate, entirely synthetic. Neither approved for publication nor qualified for Windows, WaveLab, a guest, a runner, or any operational workload. This rung has no UI mount and no production effect adapter.

## Controlling intake and baseline

- Operation IronBridge v0.1, rendered attachment reconstructed at matching reported size: SHA-256 3453fb022348827d79a2beb65bcd01b097769be886c99f1e6f66d300d50a436d.
- Relay mission directive IB01, rendered attachment reconstructed at matching reported size: SHA-256 59a5606ca2f56b8540dbd0b8035ffd770cb4afdcc6a563ff3072dd2533f6b397. These fingerprints describe reconstructed text views, not independently attested source bytes.
- Implemented against PhiMadaPrime main 68b141c5f46ad215edfe62dd9401fb62c68eb9b6 (merged XI09), base tree 140ad3ba30f5f5f996ac3c88035d1a3c70a18648. Read-only Git ref discovery found no IronBridge-named remote branch and only PR 42's merge ref. It did not establish local/unpushed work. No changes to XI, payroll, admission, scheduler, app entry points, workflows or lockfiles.
- Mikey's go-ahead covers local IB01 only. The proposed review branch is relay/ironbridge-ib01-offline-planning. Publication and any resulting existing hosted CI require separate approval. Nothing is registered, sent, deployed or merged.

## Implementation and evidence map

| ID | Contract | Implementation and local check |
|---|---|---|
| IB01-01 | Bounded versioned canonical JSON, SHA-256, typed numeric repo IDs and exact source/desk/model/recipe/workflow/toolchain/input pins | ironbridge-plan.mjs; duplicate/noncanonical JSON, unknown fields and malformed bounds rejected. Printable ASCII subset fits the fixture allowlists; generalized Unicode contracts and Rust port are deferred. |
| IB01-02 | Hold public/unapproved targets, bad sample age, unknown/tight resources, unsafe budgets, changed pins, busy or unknown host, canceled/expired evidence, stale epoch, unsupported accelerator, dependency errors | ironbridge-policy.mjs; table-driven holds; dependency graph capped at 32, pinned terminal fixture receipt required. No accelerator lane is qualified. |
| IB01-03 | Separate proposal, explicit local review, synthetic reservation, second policy check, synthetic start, and terminal receipt | ironbridge-policy.mjs; expiry and exact approval/lease witnesses, two simulated approvals competing for one slot, replay-hash mutation rejection. |
| IB01-04 | Preserve evidence after stop and restart; explicit reset only without unresolved lease; no automatic action or restored grant | Sealed event replay; interrupted running or reserved session becomes unknown and retains a simulated fence. Synthetic time comes from the test trace. |
| IB01-05 | Zero execution, credentials, integrations or rewards | Pure module tests, net-effect spies/source import check, desktop and Pages exclusion. Office/XI/ANC references are invented inert IDs, never routable. |

Numeric thresholds are policy inputs, not measured capacities: 8 vCPU, 12 GiB guest RAM, 8 GiB host plus illustrative 2 GiB desktop reserve, 50 GiB disk reserve, 5 s sample age, 60 s arm window, 15 min ceiling, and one global simulated slot. CPU load is projected but no actual pressure model is asserted; native accelerators are always held. An explicit synthetic terminal witness can clear a synthetic reservation; unknown cannot. No hypervisor, time source, lease enforcement, replay-resistant storage, process supervision or runner identity was tested. No actual approval is constructed or recoverable. This is not a live threat-model proof.

## Reproduce locally

Use the pinned base, existing lockfile-matching dependencies, and Node 24.24.0 or a compatible existing toolchain. Apply the candidate patch to a detached or new local worktree. Run:

    node --test tests/ironbridge-{plan,policy}.test.mjs
    npm test
    npm run build
    VITE_PUBLIC_PAGES=1 npm run build -- --outDir /tmp/ib01-pages
    grep -R -l -E 'IronBridge\.(NodeObservation|MissionPlan|Replay|Trace)|synthetic_private_artifacts' /tmp/ib01-pages dist

The last command must return 1 (no matches). No dependencies are added or installed. The ordinary Vite frontend build is not the Tauri bundle; native Rust, Windows build/installer and hosted CI are NOT TESTED for IB01.

Public **synthetic** test vectors: tests/fixtures/ironbridge-ib01-vectors.json. It contains canonical trace preimages as structured JSON, SHA-256 of each canonical trace, independent expected chain head for each, and expected statuses. The tests recompute canonical fingerprints with Node crypto separately from the WebCrypto implementation. The receipt also records exact tested tree, file hashes, commands, results and retained negative tests. Do not expose real data through these fixtures.

## Draft PR proposal and independent review

**Title:** IronBridge IB01: offline planning policy and replay fixtures.

Review checklist: verify the pinned base/patch, rerun the test vectors and full regression, confirm both bundle exclusions and no other file/network/process effects, inspect exhaustive deny-by-default decisions and uncertainty fencing. No publish, merge, runner, native integration, deployment, registration or workload authorization. Hand the local candidate to an independent reviewer; this builder's results are not independent verification. Signal publication/hosted CI separately, and keep IB02 and every live rung on hold until explicitly approved.
