# Autonomous Office · Rung 11 · Operation First Breath

Open Working Office → Task inbox → First Breath. You can also use Mission prep → Open First Breath. See the [first local day walkthrough](first-local-day.md). This is separate from the synthetic [dress rehearsal](rehearsal.md). The final run button makes one real loopback Ollama request and writes private Dream Desk history. It never dispatches Project 001 work.

![Mock transport and synthetic model preview in an expanded test dialog](first-breath.jpg)

## What is checked

* Check local Ollama explicitly reads the eligible inventory. Choose a model and one desk. Preview checks history, the native job slot, memory, the selected model identity and its local text-completion capability. It uses Ollama’s local tags and show endpoints. No generation or history reservation occurs during preview. It displays the challenge, fingerprint, history slots and RAM estimate. The native layer rechecks the working session, model identity, size, available RAM and unused session before recording a request. The RAM reserve is 4 GiB in addition to the file estimate and 2 GiB allowance. VRAM is observed only.
* Approval is per request. Check the consent box and click Run one live test only with permission. The local role uses automatic placement, 8,192 context, at most 2,048 output tokens, zero requested temperature, no prior turns and no custom instructions. Stop requests cancellation. A canceled or failed attempt can consume history. There is no automatic retry.
* Each desk gets a distinct elementary calculation based on its proposed specialty. An exact result requires the fresh marker, one space and the correct integer after trimming outer whitespace. This measures a narrow combination of arithmetic and instruction following. The prompt includes a SHA-256 fingerprint of the desk, saved name and role. The local report includes names. Keep it private.
* Check test history uses the newest matching desk session for the selected model name. It checks native receipt links, fingerprints, role, prompt, settings, normal stop and session uniqueness. A changed model or profile requires review. Marker mismatch warrants investigation. A correct response cannot certify identity, competence or physical context isolation. The profile digest is a consistency check, not authentication.
* Timing and reported residency reflect the provider observation for a single request. They are not hardware qualification. The copyable report contains metadata, never the raw answer. Use the Dream Desk receipt for manual inspection. No score grants mission authority.

## Independent WaveLab procedure

Keep [all nine gates](working-office.md) open. Verify the candidate hashes and backups. Use a disposable Windows profile. Record UTC, model identity, history count and inbox head. Do not assign any mission.

1. Confirm read-only startup. Enable Working Office, enter First Breath and verify no automatic inference. With Ollama stopped, manually check connectivity and record the failure. With an authorized local endpoint available, check inventory. Preview and discard. Verify unchanged history and inbox.
2. Stop here unless live testing is separately authorized. A full twelve-desk pass consumes twelve of the shared 64 history slots. Never delete personal evidence to make space.
3. With permission, approve one desk. Inspect marker, answer, timing, model, session and resource observations. Compare with the recovered Dream Desk record after restarting. Verify history grew by one, no inbox assignment was created and no other desk gained credit.
4. In this disposable profile, change the tested name and verify stale identity is flagged. Restore the original. Under separate permission test another desk and inspect both requests for distinct markers and no prior turns. Stop on unexpected outputs or provider activity. Preserve failures, unknowns and rollback evidence.
5. Source checks use node --test tests/first-breath.test.mjs and npm run build followed by node scripts/first-breath-smoke.mjs. The latter mocks IPC. Rust refusal tests use offline synthetic constraints. No live performance result follows from these tests.
