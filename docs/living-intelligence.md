# Rung 07 · Living Intelligence

Use the Windows desktop app. Enable Working Office and open **Φ World → Neighborhood → The Stack Overflow** outside replay. Choose a resident in the pub. Select **Refresh local candidates**, choose an installed model and cap, then **Save desk model**. Inspect the assigned digest. Pick a fictional topic and press **Generate one local line**. Use a non-silent round setting. Switch residents to configure another desk. Recheck inventory after switching or restarting.

![Chromium test with mocked desktop responses, synthetic hardware and a fixture model](voice.jpg)

## Scope and limits

The twelve existing desk slots share a local model catalog. The separate WebView key phimada.social.assignments.v1 retains one model name, advertised digest and token limit per desk, plus the last 96 changes. This editable preference log grants no permissions. Unassign clears a slot but retains its change history. Back up the profile and use one window.

The candidate list intersects a fresh native registry snapshot and eligible Ollama inventory. Remote aliases, incomplete identity matches and stale entries cannot run. The native request accepts only bounded controls, builds its own fictional prompt and checks completion capability, local model name and provider-advertised digest before generation. It checks the digest again afterward. This does not independently hash weight files. No project data, saved messages, previous model responses or profile names enter the prompt.

One shared Office admission slot, no backlog, no preemption. An active engineering job blocks optional dialogue. An active line can delay later jobs. Cancel before starting higher priority work. Cancellation stops reading and cannot prove provider termination. Closing the panel requests cancellation. Changing Office mode revokes the current session. Admission receipts record job metadata. Text is transient and never linked into Dream Desk, tasks, social replay or engineering evidence. The existing scheduled dialogue stays scripted. There is no automatic model substitution.

Limits are 64, 128 or 256 generated tokens, 4,096 context tokens, 90 seconds for the stream and a requested three-second keep-alive. The local loopback provider selects placement. A conservative preflight requires model size of at most 12 GiB plus 4 GiB of headroom in available physical RAM, even for resident models. This is a heuristic, not a memory reservation. The hardware button samples available parallelism, Windows RAM counters, the shared slot and Ollama-reported resident VRAM. Free VRAM, thermals, driver health, iGPU and NPU placement remain unverified.

## PhiStream review

Reviewed [PhiStream README](https://github.com/MichaelWave369/PhiStream/blob/3dbffe98092bb17843c6ed3d4ff6b129c71a7436/README.md), [hardware producer](https://github.com/MichaelWave369/PhiStream/blob/3dbffe98092bb17843c6ed3d4ff6b129c71a7436/phistream/hardware.py) and CLI. The existing reader accepts PHISTREAM_HARDWARE_SNAPSHOT_V1 and returns a bounded projection and source hash. Inspect a user-selected snapshot to compare reported RAM and CUDA memory. These can be stale. Narrow safetensors token-ID experiments and memory-tier research do not qualify general Ollama or GGUF chat. This adapter is evidence-only. No PhiStream code, weights or downloads are required.

## Independent WaveLab trials

Keep [all nine gates and rollback requirements](working-office.md#independent-wavelab-acceptance). Use a disposable profile and verify closed-app backups first. Record UTC, candidate and installed hashes, expected and observed outcomes, job IDs and evidence digests. Keep model names and output private.

1. Start read-only. Check no inference on opening, playing, replaying or switching residents. Enable Working Office separately. Check hardware against the OS and Ollama. Inspect valid and invalid PhiStream snapshots and confirm neither can enable execution.
2. Try offline Ollama. Expect refusal without fallback. Start local Ollama separately and assign two eligible installed digests to different workers. Restart twice. Verify identities, change log, disabled mode and required refresh. Generate one line per model. Check the tokens, digest, job ID, native receipt and untrusted label. Verify a capped or incomplete reply cannot become a successful line.
3. With a disposable model alias, change its digest after selection. Confirm refusal. Test a busy slot and an insufficient-memory case where available. Avoid inducing resource exhaustion. Cancel a turn, then test mode revocation. Check provider status independently. Check that no task, conversation history, saved relationship, project, or approval changed.
4. Check public preview, replay and silent mode restrictions. Rerun the nine original gates separately. Leave any case without independent evidence untested.

## Checkpoint

Base 3da8a329a07bcbccc7aff864532ba7e053bd2038 · codex/living-intelligence · [PR #105](https://github.com/MichaelWave369/PhiMadaPrime/pull/105). Linux checks included 665 JavaScript tests, 105 Rust library passes with ten ignored, ten compiled browser smoke scripts and 32 unchanged Trust Gauntlet comparisons. The optional social_loopback Rust integration test passed using a synthetic stream and mid-run digest change. Run only on a disposable host with port 11434 free. No real-model, native Windows or hardware qualification is claimed.
