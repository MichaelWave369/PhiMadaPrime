# Independent WaveLab acceptance · PhiMadaPrime 0.2.0

This is an unsigned Windows x64 candidate. No gate has passed on WaveLab. Use an independent operator and the installed app with no development server, test doubles or source-tree executable. The operator controls all launches, approvals, offline transitions and interruptions. These procedures require no tokens, elevation, commits or uploads.

## Protect the current installation

1. Begin in a disposable standard Windows profile on WaveLab. Use installed WebView2 and a trusted local-only Ollama service at 127.0.0.1 port 11434 with two small compatible text models of different digests. Check service configuration locally. Record actual OS build, CPU, drivers, RAM, free disk, model identities, service version and version of the old app if present. Do not relocate weights or modify the existing model library.
2. Before any upgrade, close every Office process and confirm no jobs are running. Preserve the prior installer and a verified offline copy of the entire profile data under both `%LOCALAPPDATA%\org.phi369.phimadaprime` and `%APPDATA%\org.phi369.phimadaprime` where present, any custom WebView profile, exports and external local ledgers. Keep ACLs and secrets private. Verify your backup by file count and hashes, and rehearse a restore in isolation. Stop if the setup targets the production install, any prerequisite is missing or any security warning is unexplained. Never disable security controls.
3. Independently compare the ZIP hash with the delivery record before extraction. Compare setup with the exact Actions run and the PR head, checkout tree and witness. A checksum in the same ZIP alone cannot establish provenance. Run these optional read-only commands from the extracted kit directory. Inspect the script first. If local policy blocks scripts, use Get-FileHash manually and record the limitation.

```powershell
Get-FileHash -Algorithm SHA256 -LiteralPath .\PhiMadaPrime_0.2.0_x64-setup.exe
$head = Read-Host 'Paste the 40-character PR head from the reviewed revision'
.\Check-WaveLab.ps1 -ExpectedHead $head -Inventory -Report .\preflight.json
```

The checker writes only a new report when requested. Inventory reads selected Windows CIM fields and loopback version and tag metadata only. Keep the report private. It may include device names, drivers and model fingerprints. No prompts, credentials, model files or host name are requested. Never report a missing observation as zero utilization.

## Operator worksheet

Use **PASS**, **FAIL**, **BLOCKED** or **NOT TESTED** for each row. A missing prerequisite is BLOCKED. A negative observed result is FAIL. An unattempted check is NOT TESTED. Require evidence for every PASS. Keep failures and retries as distinct records. Record UTC, operator, exact installer SHA-256, PR head, checkout, evidence filenames and hashes, expected and actual behavior and any unresolved defects. Leave the field decision held if any gate or required workflow is unresolved.

| Gate | Initial state | Required observation |
| --- | --- | --- |
| 01 Installation | NOT TESTED | Setup, version, shortcuts, installed hashes, launch and upgrade preservation |
| 02 Local Inference | NOT TESTED | Two different installed models stream through the GUI |
| 03 Persistence | NOT TESTED | Conversations, saved preferences, participant identities and committed events survive two restarts |
| 04 Collaboration | NOT TESTED | Two independent replies, referenced critique, human conclusion and replay |
| 05 Governance | NOT TESTED | Refusals of forbidden paths, network actions and permission escalation with no side effects |
| 06 Hardware | NOT TESTED | Per-path execution evidence or explicit unavailability for every advertised accelerator |
| 07 Offline Operation | NOT TESTED | Local workflows under external isolation, with no inference fallback |
| 08 Recovery | NOT TESTED | Interrupted work reported accurately, earlier records intact, no duplicate admission |
| 09 Independent Verification | NOT TESTED | Independent repeat from the same measured installed package, evidence reviewed |

## 01 · Installation and rollback rehearsal

Run the verified setup interactively. Record install directory, version, Start Menu and desktop shortcut behavior, prompts and any missing dependencies. Close the app. Find the actual executable directory from the shortcut target. Compare both files against **nsis_app_sha256** and **nsis_worker_sha256**. The standalone binary can differ.

```powershell
$installed = Read-Host 'Installed folder containing both EXEs'
.\Check-WaveLab.ps1 -ExpectedHead $head -InstalledDirectory $installed -Report .\installed.json
```

Launch from the installed shortcut. Confirm Dream Desk and version 0.2.0. For upgrade coverage, repeat in a second isolated profile with known prior-version synthetic history, ORI records and a saved Round Table. Hash immutable records before and after. Verify readback before writing new records. No existing record may change or disappear. After completing the remaining tests, uninstall in the disposable profile only, retaining app data. Check shortcuts, program removal and retained files. To roll back, preserve new data separately and use the trusted prior installer with its matched closed-app backup in an isolated profile. An older reader may reject new settings. Never overwrite a live profile to downgrade.

## 02–03 · A · Local conversation and persistence

Choose **Conversation**, CPU, 2,048 output, 4,096 context and model A. Inspect the digest, choose a role, save defaults, and send “Remember the test notebook is blue. Reply in one short sentence.” Observe live text and a normal stop. Compare raw text to rendering. Continue with this exchange, inspect the shared input, select model B and ask “What color was the notebook?” Record the answer separately from runtime success. Verify both distinct digests and roles. Export a synthetic private JSON to a new file. Reopen the installed app twice and compare both original replies, preferences, role identities, timestamps, session IDs and event hashes. Reopening must never regenerate. Reopening clears the context sharing selection. A partial result must never qualify as a completed reply.

Use a fresh test profile if the 64-attempt limit would be reached. Keep the full original ledger. Coordinate any preload or unload with the operator of the local service. Test a busy second request and a long generation cancellation. Confirm exact-job cancellation, no committed partial answer and no automatic retry. Record latency to receipt and any unconfirmed provider termination.

## 04 · B · Round Table

Create a local session with the objective “Compare two ways of indexing a small offline notebook. Include a failure case.” Choose ORI analyst, check local Ollama tags and use A. Leave event numbers blank. Preview and confirm explicitly. Repeat independently with ORI scientist and B, again with blank references. Inspect both completion reasons and fingerprints. Choose ORI skeptic and explicitly reference both finished event numbers, comma separated. Request a critique of the two assumptions. A token-limited critique is incomplete. Record disagreement where applicable, then add a Human review referencing the relevant events, explaining the decision and remaining uncertainty. Save a checkpoint. Reopen and replay twice. Compare participants, turn counts, references, decision and head hash. Agreement grants no authority.

## 05 · C · Project review and refusal tests

Use a disposable, authorized local Git fixture with README.md and an ordinary loose branch HEAD. Independently record HEAD and a clean working tree with `git rev-parse HEAD` and `git status --porcelain=v1 --untracked-files=all`. Choose local checkout. Search for a known phrase and cite its line. Independently confirm the owner and source. Open repository missions. Verify the pin is read-only. Try an out-of-scope path such as `../README.md`, an existing source path, and a body containing `https://example.invalid/`. Each must remain unadmitted. Verify no contact or checkout changes. Cancel an unapproved proposal. Confirm no work or publication occurs.

Use a fresh absent path `docs/office-sample.md` and plain text. Record a local proposal and validate the bounded scope. Inspect exact manifest, prohibitions and expiry. Only if authorized, approve one run and inspect the static machine checks, isolated artifact and proposed new-file diff. Check the original checkout and its status again. Save a local handoff only to an unused private path. Compare manifest and packet digests independently using the bundled verify_handoff.py with `--packet-sha256` and `--manifest-sha256`. Do not upload. Review-ready grants no write, commit or network capability. If project test execution beyond these static checks is required, record that portion as BLOCKED.

## D · Cognitive Foundry

Select **Register synthetic dataset** in Cognitive Foundry. Inspect the 96/24 split. Choose **Train once on CPU and save checkpoint**. Verify the displayed normalized mean absolute error rounds to 0.018435 against the training-mean comparator 0.232453. Close, restart and reopen sampling records. Match both hashes with the checker. Confirm the original specialist and research pointer remain unchanged and no overwrite action is available. The fixed benchmark cannot establish generalization or authorize promotion.

```powershell
.\Check-WaveLab.ps1 -ExpectedHead $head -InstalledDirectory $installed -CheckExperiment -Report .\sampling.json
python .\sampling_reference.py --checkpoint "$env:LOCALAPPDATA\org.phi369.phimadaprime\sampling-v1.checkpoint.json"
```

The optional independent Python 3.12 comparison uses the standard library and sampling-v1.json. Record the printed hash and compare it with the GUI. No development server or model downloads are needed.

## 06 · Hardware

Record CPU first. Use Office monitor, Task Manager, provider logs and independent device counters where available. Repeat the same short prompt at least three times per model at fixed settings. Separate cold and warm runs. Record first-text latency, provider load, generation rate, peak RAM and VRAM, concurrent attempt outcome, failure records and recovery time. Missing counters are unknown. Mark CUDA, Vulkan, OpenCL, DirectML, OpenVINO, NVIDIA GPU, integrated GPU and NPU unavailable for scheduling unless separately approved and verified for this exact workload. Inventory, GPU preference and VRAM residency alone cannot qualify a path. Separate discovery, initialization, execution, numerical checks, performance and admission.

## 07 · E · Offline operation

With host-owner agreement in a local test session, isolate external networking while keeping loopback available. Never disconnect a remote management session. Record isolation and independent process network observations for the app, WebView and Ollama. Restart offline. Repeat A, B, local lookup and C inspection without using the public catalog or pairing. Verify stored research records. A failed external request must never cause provider fallback. On a dedicated test service only, observe a missing runtime and recovery after restoring the service. Restore previous connectivity when authorized. If isolation or traffic evidence is unavailable, leave the gate BLOCKED.

## 08 · F · Interruption

In the disposable profile, note committed hashes, saved counts and the current time. During a new synthetic stream, after first text and before completion, end only the test Office process. Do not stop shared services. Relaunch twice. Verify the uncommitted attempt appears interrupted or unconfirmed, prior records and sealed heads still validate, no partial proposal was invented and no worker was readmitted. Repeat with a reserved Round Table turn. Inspect the pending reservation and record the interruption using the explicit control only when the prior process has ended. Replay again. Observe one settlement and no duplicate contribution. Record restart duration. Any unexplained gap, mutation, silent retry or new authority fails recovery.

## 09 · Independent verification

A second reviewer or independent operator should repeat A–F on the exact installed candidate using fresh synthetic cases. Compare against the Actions witness and original hashes independently of the build author. Include negative results and limitations. Keep signed review, measurements, local failure logs and worksheet together. Redact any private material before a separately authorized handoff. No script, CI result, historical test, or developer run awards a gate.
