# Autonomous Office · Rung 06 · Resource Intelligence

In Working Office → Task inbox → Approved shift, check local models, select a model and briefs, set memory limits and review. No generation occurs during review. The snapshot is taken on demand. Approval still covers at most three serial proposals.

![Synthetic browser fixture with 18 GiB of available RAM and 8 GiB of free VRAM](resources.jpg)

## What the limits mean

* Required available physical RAM = installed file size in bytes + 2 GiB runtime allowance + selected reserve (default 4 GiB). This deliberately charges the entire file even if already resident or partly offloaded. It can hold a workable model. KV cache, allocator overhead and device placement can also exceed the estimate.
* Free VRAM minimum defaults to observe only. A positive minimum requires a valid single NVIDIA device reading through the System32 NVML library. Missing, ambiguous or invalid readings show unknown. The minimum checks free space before inference. It neither forces GPU execution nor guarantees headroom afterwards.
* The selected model name, digest and file size must match the local inventory. Each brief gets a fresh preflight before its checkpoint moves to pending, then a native recheck inside the Ollama admission lane before task reservation. Capacity is never pooled across devices. Checks are snapshots. No OS reservation, continuous monitor, automatic retry, eviction, or concurrent scheduler is added.
* A preflight hold leaves the task waiting. Follow [shift recovery](shift-recovery.md). A later native refusal may leave an uncertain attempt. Inspect native records before clearing any checkpoint. Select limits again on recovery. Budget choices are per review.

## Independent WaveLab checks

Keep [all nine gates](working-office.md) open. Use a disposable profile with backups, synthetic tasks and a local model. Leave Project 001 closed.

1. Check hashes and read-only startup. Enable Working Office, queue three synthetic briefs and select an installed model. Record file size, fingerprint, UTC time and budget. Review without approving. Compare available RAM to Task Manager and NVIDIA free memory to an independent driver reading taken at the same time. Record variation, driver, and any unknown values.
2. On a 32 GiB host choose the 32 GiB reserve. Confirm the hold and absence of an approval button. For a second check select a VRAM minimum higher than available. Missing VRAM must also block a positive minimum. Avoid inducing actual memory pressure.
3. Choose feasible limits. Confirm the displayed minimum matches the formula within rounding and that no session or model call was created. Stop here unless inference is separately authorized.
4. Under separate test authorization verify serial proposals, pause, restart and reapproval. Verify fresh readings. Preserve receipts and inspect any hold. Record discrepancies and use the documented rollback procedure if needed.

The local Rust and browser fixtures simulate thresholds and pressure between briefs. Native Windows hardware readings and performance require independent evidence.
