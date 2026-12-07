# First Office R2.0 · Operation Human API Liberation

Baseline: [R1.6 PR #74](https://github.com/MichaelWave369/PhiMadaPrime/pull/74) merged at `8ed04e89e5c7cc6bd6a7510ea709db6ced79a548`. This is the native repository desk's **documentation-only** workforce rung. The worker is deterministic code, not an autonomous model, and cannot launch commands, contact a repository, or write into a checkout. Public Pages do not expose the desk.

## Authorization contract

The local human supplies a repository identity, exact lowercase commit SHA, one **new** `docs/<basename>.md`, objective, title and bounded plain Markdown body. No shell, network, code edits, credentials, deletions, overwrites, remote writes, deployments, merges or delegation rights are implemented. A valid pinned-shaped commit string in the app is not proof the commit exists or that the path is absent; both are independent checks before any live pilot. Repository case is preserved; aliases, branches, path globs, nested directories and Windows device filenames do not broaden scope.

A canonical SHA-256 over the complete manifest is the mission identity. It binds repo, source, path, exact prose, role labels, gates, prohibitions, resource limits, network policy and expiry. `SCOPED` is not approval. A trusted local operator confirmation of the exact manifest admits one deterministic worker. One click advances queued, running, isolated materialization, read-back verification and readiness. These are separate durable witnesses, not multiple user approvals. A stale ledger head, changed digest, wrong transition or duplicate same-source path is refused. 15-minute authorization from proposal, 4 KiB output, 5-second worker/verification budgets, one local process slot, 32 missions, 16 durable events per mission. No background dispatch. Expiry checks happen at admission and commit boundaries; the time limit does not promise an OS-blocked sync will be forcibly interrupted.

All lifecycle states live in an append-only local chain: PROPOSED → SCOPED → AUTHORIZED → QUEUED → RUNNING → VERIFYING → REVIEW_READY → CLOSED. BLOCKED, FAILED, CANCELLED, EXPIRED and REVOKED remain visible. Each has a distinct actor/step binding. Revocation/cancellation are local and terminal. A worker holds one short exclusive lock; another action cannot take the slot mid-materialization, and no new delivery or export occurs after revocation. Previously copied packages remain **authority NONE**, not callable grants. There is no signature, identity provider, Jira/GitHub scheduler or privileged queue.

## Isolation, verification and recovery

- Only app-local per-mission immutable rows and a fixed scratch `artifact.md` are written. The specified repository path is intent, not an OS destination. Native storage uses Continuum’s existing hash chain and ORI’s exclusive publish-once and bounded read primitives. Rows, prior hashes and type-specific evidence are independently reconstructed on every open. Exact manifest reapproval is necessary for a different source or scope.
- Runtime read-back is a **static verifier**, not an independent human reviewer or project CI. It parses heading and body and independently checks approved exact bytes, UTF-8/LF, path and receipt scope. The separate Python implementation checks the native handoff against two externally provided digests and recomputes the artifact. Neither establishes the truth of the prose, existence of the Git commit, ownership, historic signature, or ability to publish.
- Cold recovery can verify an intact artifact that the previous run already published; it never restarts a consumed RUNNING row. If no artifact was committed, the durable result is BLOCKED. A still-authorized QUEUED state can be explicitly continued; replays themselves are read-only. No auto-regrant or automatic recovery action.
- The exported local `.workreview` contains exact plain text, source/target, manifest digest, ledger head and static verification receipt for independent handoff. It is not a PR or a credential. This rung never sends it, creates branches or merges. Export is a deliberate local path selection only; older packets cannot authorize any later effects.

## Existing-system map

| System | Verified contract and implementation boundary |
|---|---|
| [Agentora at 90cc2dc](https://github.com/MichaelWave369/Agentora/blob/90cc2dc02af881ac9af9936cbca0ef1a3846e3bf/docs/FLEET_R03_VERIFICATION_INTAKE.md) | Existing PhiMada verification intake is held for operator review. One-repo and continuous-session workflows already gate task digests in a protected environment, but have separate external publisher and merge paths. We preserve the held handoff pattern and do **not** dispatch those privileged workflows. |
| [PhiBot at cd5c5f5](https://github.com/MichaelWave369/phibot/tree/cd5c5f5c406e5788b8ad9fa34ab20aeaab4353bd) | Existing specialist review and PHIBOT-40→43 exact local doc proposal, interactive apply, independently verifiable commit, read-only GitHub status. Preserve interactive permission; deterministic doc rehearsal requests no model and does not call PhiBot’s write route. |
| [PhiGenesis at 0ea4c24](https://github.com/MichaelWave369/PhiGenesis/blob/0ea4c24a3b0961fccf7d38cf2d8445e24df391bc/runtime/cycle3/session.mjs) | Reserve-before-start, distinct receipt/checkpoint and cold replay patterns. Existing native chain/slots are reused rather than spawning a second authenticated runtime. |
| JoyVein369 | No accessible canonical source or authorized broker found. No fabricated API, token exchange or production permission claim. This small policy implementation intentionally grants only local materialization and static verification. |
| [Vibe at 9bcfa4c](https://github.com/MichaelWave369/Vibe/blob/9bcfa4cb7d89ba584dfca25276c4f5c72c1c9dd7/docs/muse_integration_contract.md) | Scope and evidence share exact digests; Vibe structural agreement and ordinary verification are never write authority. Existing Round Table report interoperability unchanged; native prose is not represented as compiler-verified Vibe. |
| [PhiTriBrain369 at d3fc40f](https://github.com/MichaelWave369/PhiTriBrain369/blob/d3fc40f51c29d3e13db2d9bea2fcfb6c96375fda/docs/OPERATOR_BRIDGE.md) | Preserves witness/interpretation/steward boundaries and keeps custody local. No automatic import or write. |
| [PhiVital369 at c15469f](https://github.com/MichaelWave369/PhiVital369/blob/c15469f9a08945d25e90e644aa14ac1f8eaede85/docs/API.md) | Recovery/observation are separate, no replay of permission. Pilot only uses deterministic local receipts; no PhiVital recovery calls, new telemetry or credentials. |
| [PhiServe at 9c341cd](https://github.com/MichaelWave369/PhiServe/tree/9c341cdb9dc24a590e78ca0e51a44a958b2844f7) | Actual local inference registry/admission is not authorization. Not used because this worker performs no inference. |
| PhiMadaPrime | Existing repository desks, native Office local custody, shared pinned Continuum implementation, ORI bounded I/O and operating-system picker. Other native workflows remain separate. |

## Threat model

| Threat | Enforced boundary and residual risk |
|---|---|
| Malicious producer text or forged output | No shell, command, code rendering, network, Git API or executing supplied content in this module. Exact stored bytes, no links/fences/HTML in admitted docs, inert preview. Static lexical filtering is not a semantic security review of prose. |
| Manifest substitution, alias or scope expansion | Exact slug/path/SHA/content/budgets are bound. Forged or stale digests refused. Lowercase one-file path, Windows device exclusion, no absolute or parent paths. OS file chooser can export only to a new local file outside app data. Git identity and actual diff still require independent publisher review. |
| Crash, double admission, forged completion | Exclusive lock, append-before-effect, immutable file publication and separate read-back. Interrupted work cannot blindly rerun. Refuse changed rows, gaps or artifacts. Same-OS-user rollback, deletion of a complete suffix, full re-seal, clock changes, and OS-level races are not prevented by an unsigned local store. Protect the account and independently retain heads/digests. |
| Approval persistence beyond scope | Plaintext receipts are inert, active expiry guarded, review/merge/deploy outside capability. A copied handoff cannot be recalled, so the authorized publisher must freshly verify scope and authority before external effects. No access to credential stores. |
| Reviewer confusion | Static verifier, separate offline verifier, human acceptance and remote PR/CI are different findings. Absent evidence is not a pass; simulated or local rehearsal data is labeled. |

## Rehearsal and proposed live pilot

A synthetic repository identity is used in tests. The Rust pipeline emits a real file and handoff; the separate Python verifier checks the same bytes. Cold child processes recover one existing artifact, block one missing artifact without rerunning; tests also cover scope, expiry, content, queue exclusion, revocation and duplicate refusal.

```sh
cargo test --locked --manifest-path src-tauri/Cargo.toml --no-default-features --lib
python -Werror -m unittest discover -s integrations/workforce -v
npm test
npm run build
npx playwright install chromium
node scripts/workforce-desk-smoke.mjs
```

For cross-language evidence, set `PHIMADA_WORKFORCE_SYNTHETIC_PACKET` to a new temporary file, run `cargo test --locked --manifest-path src-tauri/Cargo.toml --no-default-features --lib pilot_exact_scope_single_gate_to_review_with_verifier_and_real_handoff -- --nocapture`, and pass the two emitted fixture digests to `python integrations/workforce/verify_handoff.py FILE --packet-sha256 DIGEST --manifest-sha256 DIGEST`. Only the ephemeral synthetic environment may use the fixture writer.

**Live pilot unresolved, not run.** Proposed mission: on `MichaelWave369/PhiMadaPrime`, add only `docs/first-office-workforce-pilot.md`, a short playbook explaining how to read receipts and blocked/revoked outcomes. Use one exact reviewed commit pin, verify the path does not exist, one bounded local worker, independent operator-supplied digest and a fresh inspector verifying the exact Git parent/tree/file/CI. With explicit scope, a separate publisher may create only one draft PR on the dedicated pilot branch, never merge or deploy. Pin drift requires a revised explicit approval, not automation. Native Windows desktop acceptance and this separate live pilot are not inferred from the product build.

### Retained synthetic witness

[Exact native rehearsal packet](../integrations/workforce/fixtures/rehearsal-001.workreview) and [offline verifier result](../integrations/workforce/fixtures/rehearsal-001-independent-witness.json), never live authorization:

- Packet SHA-256: `a2dd96b0881e0852ac9944e81ea578e0626f5f2b65e0fe608642628b651271d8`.
- Manifest SHA-256: `ff7750c673d59311574ea4004d8e90530119334f26b224ffee0e0de5d087e995`.
- Bounded document SHA-256: `ce13513f27a0b07fb73c33b099478d4c3834fbe93bcbb9411e2c91a16ef0d421`.
- Reported chain head (native tests independently reopened the original ledger; offline packet verifier treats this field as reference, not proof of the chain): `6e9ef3ff5d31a35a2870621d2767f5d660d1a05be073f545c5b284e9fe2dba6e`.

The checked-in snapshot is time-bound historical fixture data. A fresh fixture run gets new time-derived manifest/ledger/packet digests and the same deterministic document bytes for the same text.
