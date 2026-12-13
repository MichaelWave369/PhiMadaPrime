# ΦFoundry · 0.11.0

Open **Φ World → ΦFoundry**. Research controls require the Windows desktop in Working Office mode. A desk identifies the reviewer. No resident Ollama model runs here.

![Chromium preview with simulated desktop transport and archived data](lab.jpg)

This preview uses simulated desktop responses. It does not establish native execution.

## Independent WaveLab procedure

Use a disposable account and the [nine acceptance gates](working-office.md#independent-wavelab-acceptance). Keep each gate untested until independently exercised. Record the package hash, mode, expected and observed results, and any failure. Keep exports local.

1. Start in read-only mode. Verify the lab cannot execute. Switch to Working Office. Opening the lab must start no experiment.
2. Select **Inspect archived comparison**. Compare the three sampling policy errors with [the original evaluation](../experiments/cognitive-foundry/evidence/evaluation.json). Verify 144 holdouts, zero overlap and dataset fingerprints. Lower error is better. This is a historical measurement.
3. Choose a desk, check the nine specialists and propose a repeatability test. Export the proposal. Verify the selected specialist, bundled example and checkpoint. Change desks and verify that the proposal clears.
4. Prepare another pair, review the input, tick the box and decline the Windows dialog. Expect no trial evidence. Repeat and approve only if the three fingerprints agree. The native evaluator rechecks the catalog and runs the same example twice, with no project input. Each call has its own worker timeout.
5. Export trial evidence before leaving. Verify the desk and fingerprints against the proposal, a successful job with no cancellation, two timings and two artifact hashes. The match indicator must agree with hash equality. SHA-256 covers the Rust JSON serialization of each artifact. Timings include worker overhead. Matching demonstrates repeatability for this example only. It cannot establish quality or authorize promotion.
6. With the dialog open choose No to stop. During an admitted run, request stop and wait for worker exit. If the job already finished, record the cancellation case as untested. Check that no partial pair is accepted. Return to read-only mode and verify controls lock.
7. Propose sampling training. Check the [fixture](../integrations/sovereign-office/sampling-v1.json), 96 training rows, 24 holdouts and 80 passes. Exporting the plan and opening Cognitive Foundry for review must leave training, model admission and deployment unchanged. Any actual training requires the separate Cognitive Foundry process.

## Scope and regression checks

The executable path uses the existing PhiBot Model Foundry CPU worker. The lab does not add executable adapters for ΦModel Forge, ΦNine Mind or ΦNeural Tiny, or expand PhiStream permissions. No model download, private training input, dispatch or merge is authorized.

Run npm test, npm run build and node scripts/research-smoke.mjs with Playwright Chromium. The smoke test uses a simulated native bridge. Run cargo test --locked --manifest-path src-tauri/Cargo.toml --no-default-features --lib for local Rust checks. Windows CI separately selects the ignored packaged_registry_round_trip tests with build fingerprints set.
