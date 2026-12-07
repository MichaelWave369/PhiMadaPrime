# First Office R1.6 · Operation Round Table

Base: accepted R1.5 [PR #73](https://github.com/MichaelWave369/PhiMadaPrime/pull/73), merged at `f1fa037d2d5e4a35f545f01e2ed996b00358cae2`. This is a local review workspace. It does not write to repositories, publish, run arbitrary programs, synchronize memory, grant permissions, or start R2.0.

## Actual participant and integration map

| Participant/system | Verified wiring and boundary |
|---|---|
| MichaelWave369 | Local human writes the shared objective, reviews an exact single-turn preview, records disagreements and decisions. Local operator entry is not biometric, cryptographic, or remote identity proof. Decisions are advisory within the session, never an execution grant. |
| Relay | No authorized native PhiMadaPrime→external Dot endpoint was found. No new endpoint, webhook, browser token or private tool session was repurposed. Review a selected plaintext request, manually transfer it if desired, and import a separately fingerprinted reply. The author label is **self-reported**, not authenticated. |
| Monday Local | Existing bearer-paired original 0.2 adapter: local sparring with memory off, no notebook, no source URLs, and no unstated prior turns. Paired status is observed only on explicit probe. A successful call is attributed to that paired route and advertised model tag; it does not establish model weights or literal identity. |
| ORI | Existing R1.5 native single-model prompted perspectives via fixed-loopback Ollama. The role, tag, before/after provider digest and completion state are evidence, not proof of weights. No automatic reads/writes to the private ORI experience store. |
| Vessie, Gaia, BrainC, PocketBrain | Actual prompted Dream Desk roles, separately available in their existing workspace; roster displays these, but Round Table does not launch them. |
| Existing Ori Council | Design roster/blueprints retained from ThinkTank. Not connected or claimed live. |
| Nine PhiBot specialists | Enumerated from the unchanged manifests by the existing native specialist boundary, not availability claims. Each explicitly reviewed exact JSON brief goes to the pinned packaged worker and original domain validator. Only the brief reaches the worker; selected discussion refs remain custody links. Round Table stores the verified proposal and receipt, not execution permission. |
| [Vibe at 9bcfa4cb](https://github.com/MichaelWave369/Vibe/blob/9bcfa4cb7d89ba584dfca25276c4f5c72c1c9dd7/docs/muse_integration_contract.md) | Uses selected v1 `merge_verify` report projection in manual packets: original report digest, separate structural merge state and ordinary verification state. Existing `negotiate`, `intent-brief`, and `proof-brief` remain separate. This is **imported/advisory**, not local execution of the pinned verifier or verification of natural-language agreement. Policy and human decision are not inferred. |
| [PhiGenesis at 0ea4c24a](https://github.com/MichaelWave369/PhiGenesis/blob/0ea4c24a3b0961fccf7d38cf2d8445e24df391bc/runtime/cycle3/session.mjs) | Reuses reserve-before-start, checkpoint and cold replay semantics, not the authenticated Node session daemon. The native bus directly reuses the pinned Continuum chain and ORI exclusive storage primitive. No PhiGenesis executable or key is opened. Manually imported checkpoint references are advisory. |
| [PhiMemory9 at d6e5ab1b](https://github.com/MichaelWave369/PhiMemory9/blob/d6e5ab1bead458d9af37636d2e81782bf4314276/docs/LIVING_MEMORY_V1.md) | Existing PhiGenesis bridge permits explicit read-only scoped snapshot metadata. Production permission remains separate. R1.6 has no auth-equivalent native connector, reads no live store, and can retain manually selected metadata fingerprints only. |
| JoyVein369 / PhiOS | No accessible canonical JoyVein369 source or live broker found. Inspected mock-only PhiBridge369 and JoyVein-style designs; these are not credentials or grants. [PhiOS pre-admission](https://github.com/MichaelWave369/PhiOS/blob/883a97a1797ab05ccfda866a2872a9a548a5eca6/docs/PHIOS_VIBE_NATIVE_PRE_ADMISSION.md) rechecks authenticated local eligibility but is not kernel admission or production permission. No service is invented. Authority stays NONE at every Round Table step. |

## Bounds, replay, and decisions

- Stable session UUID and event sequence IDs, immutable human objective, canonical ordered records, predecessor hashes, explicit reviewed references, and turn budgets. No silent history edits or automatic continuation. Revision changes use a note or new session, never rewrite the objective.
- Up to 24 sessions, 128 rows per session, 12 attempted turns, 32 KiB per row or portable file, 4 optional selected excerpts per model/packet, and 8 refs for a review/plan. No uploads, repository connectors, filesystem tools, terminal prompts or external dispatch. Excerpts can contain sensitive text; inspect the preview before sharing outside the trusted local profile.
- At most one admitted native inference request at a time. Exact role, model tag, input, context packet and selected refs are fingerprinted before generation, with a stable session-bound request ID. Identical input even under a new ID is rejected within the same session. New intent or changed context is a new explicit decision; no runtime reruns during load. A Windows desktop admission lock also protects the brief settlement gap between native worker receipt and Round Table result commit.
- Durable reservation is distinct from provider activity and receipt. Crash/ambiguous settlement can leave a pending turn. On cold open do not send again. If the process no longer owns the turn, an explicit action records unknown interruption without claiming any provider stopped. A cancellation receipt distinguishes confirmed worker drain/not-started from an unconfirmed provider stop. A native provider return without a Round Table commit is not a saved contribution. File failures are not retried with new work.
- The deterministic plan assembly quotes bounded inert excerpts and cites existing contributions and open disputes; it is not an endorsement. Disagree using two existing references. Settle/defer explicitly with the discrepancy and its underlying refs. Old reviews, individual proposals, artifacts and contrary evidence remain visible.
- This is hash-linked, not signed or encrypted at rest. The trusted same-OS-user can delete a suffix or completely reseal a private directory; record a trusted checkpoint head separately when this matters. Windows hard-link storage is required; no power-loss guarantee claimed. The session list displays genesis identity, not a live feed. No private data were copied out of the profile during verification.

## Manual interoperability

Save a fresh `.roundreq` in a private nonsynced local folder (outside the Office app-data tree). It contains the objective and explicitly selected excerpts only, not whole conversations or raw Foundry artifacts. Review it before transferring. Hashes establish exact bytes, not trust. Request and reply SHA-256 should travel separately from the corresponding files. Selected Vibe reports can contain private paths; the helper emits only their hash and narrow merge/verification projection, not raw report text.

```sh
python integrations/round-table/reply.py review.roundreq EXPECTED_REQUEST_SHA256 draft.txt review.roundreply --author Relay
# Optional with an independently run, explicitly selected original report:
python integrations/round-table/reply.py review.roundreq EXPECTED_REQUEST_SHA256 draft.txt review.roundreply --author Relay --vibe-report result.json
```

Import the reply using the printed **reply** digest. The request binding, session identity, advisory schema, digest, zero authority and single-use receipt are checked. There is no guarantee the asserted author sent it, that the linked verifier really ran, or that those statements are correct. Review before relying on anything. Offline workflow: no Relay API.

## Reproduction and observed limits

```sh
cargo test --locked --manifest-path src-tauri/Cargo.toml --no-default-features --lib
npm ci --no-audit --no-fund --ignore-scripts
npm test
npm run build
npx playwright install chromium
node scripts/round-table-smoke.mjs
```

The isolated acceptance reused the original verified Monday 0.2 archive, real paired HTTP and its native client; dialogue was synthetic. Native ORI generated through an isolated mock Ollama endpoint, not downloaded or live WaveLab weights. A real original PhiEngineer checkpoint and original domain validator returned artifact SHA-256 `c1eca5c2c9c32d0a75f076bcfa20894c0b05f0f88aca3c8e7d6e65876e27e643` in the fixture. The bus retained each provenance-bound contribution and assembled a reviewable plan. A child process exited after a durable reservation. On replay the discussion, plan and reservation survived; duplicate resubmission was refused. The harness checked exactly one Monday chat and one ORI generation and no private memory read. Chromium exercised the production frontend against mock IPC (native-only visibility, explicit confirmation, selective disclosure, inert output, packet custody and replay).

For full reproduction on an isolated host only, use the original pinned Monday 0.2 archive, a prebuilt Foundry worker with both build-time `PHIMA_FOUNDRY_WORKER_SHA256` and `PHIMA_FOUNDRY_NATIVE_SHA256` pins, and an unused loopback port 11434. Set `MONDAY_LOCAL_TEST_ZIP` and `PHIMA_ROUND_TEST_WORKER`, then run `python integrations/monday-local/round_table_fixture.py`. It fails closed if an existing process is listening. Native Windows CI separately runs the actual packaged specialist with pinned runtime fingerprints; it is not WaveLab field acceptance.

### WaveLab field acceptance (not run here)

Use the exact CI artifact in a disposable Windows profile, with existing preferred local inference services only. Open **ThinkTank → Round Table**, create a synthetic objective, and add a nonsensitive note. Probe explicitly. If Monday is paired, request one critique with just that note. If an eligible local model is advertised, select ORI skeptic and ask what assumption to test. Supply the exact small known PhiEngineer JSON fixture from `src-tauri/src/round_runtime.rs`; verify its fingerprint before approving the one bounded handoff. Assemble the plan from the three completed result IDs. Record a disagreement and a human review with both original references, write a checkpoint, then restart and match session head and event count. Test cancellation only on a synthetic local turn when permitted; never stop unrelated workers. For portable verification exchange a synthetic packet manually, reject an incorrect digest, and admit the valid reply exactly once. Preserve unsigned/transcript trust limitations. No new repository authority or pipeline dispatch.
