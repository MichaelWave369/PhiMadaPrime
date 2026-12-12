# Sovereign Office 0.2.0 · Windows x64 candidate

**Field decision held.** Use [the independent WaveLab procedure](WaveLab-acceptance.md) before operating with private data. Keep the signed-off worksheet with the exact installer fingerprint. See the [baseline audit](sovereign-office-audit.md) for original capabilities, historical builds and integration sources.

## First session

Launch the installed PhiMadaPrime shortcut. Dream Desk reads local history and asks the existing Ollama service for tags on 127.0.0.1 port 11434. Leave Directory's public GitHub catalog unloaded for local work. To start a chat, choose a small installed text model, select Conversation, leave CPU selected and type a message. Expand Model details to inspect its advertised digest, choose parameters and save defaults. Saving defaults excludes prompts and instructions. History includes request text, preferences and results in plaintext. Use the same OS privacy precautions as for private documents.

Use **Continue with this exchange** after a normal stop. Inspect everything in Selected context before sending to another model. Each send includes only the selected same-session exchanges. A recovered request shows the original answer and clears the sharing selection. Select context again deliberately. New session retains previous records. Close a draft with no unsaved text you need before changing rooms. Project notes are transient.

If startup reports no models, check that the existing service is running and that two compatible models are already present. Refresh inventory. Missing or changed saved tags require explicit reselection. A remote marker, ambiguous name, absent completion capability, oversized manifest, bad digest or failed post-check can prevent use. Model Registry can fingerprint a selected GGUF without importing it. No model downloads or automatic backend change. Incomplete output can be inspected but cannot become selected context. Reduce the request or increase context with care. Increasing context can consume substantial memory.

## Execution and trust boundaries

```text
Windows / WebView2
  ThinkTank -> Dream Desk -> native single-flight guard -> Ollama loopback
           |                   |                       -> transient text
           |                   +-> sealed start / finish -> explicit replay
           +-> Round Table -> reserved ORI or Foundry turn -> human review
           +-> Project review -> fixed read set -> isolated docs proposal
           +-> Sampling experiment -> pinned CPU fit -> separate checkpoint
           +-> Monitor -> local status, residency, optional PhiVital
  Directory -> user-requested public GitHub catalog
```

* The Windows picker restricts checkout inspection to the selected local fixed-drive tree. HEAD must be detached or a loose local branch. The eight exact names in the UI are limited to 64 KiB each. Links, redirected paths and unusual refs may be refused. No Git config, credential access, repository commands, arbitrary tests or writes. Use trusted, quiescent test files. Metadata checks cannot make a concurrently hostile checkout safe. Contents may differ from the commit. Repository identity is supplied by the human. Re-select before proposing after changes. [Workforce](first-office-workforce.md) remains an isolated, new-Markdown-only pilot.
* The native provider is loopback-only, with proxies and redirects disabled. Dream Desk and ORI check local inventory and completion metadata before generation. The separate Monday service is optional and requires its own pairing. Treat the service and the OS as trusted dependencies. The app cannot establish their egress policy. Confirm offline behavior separately. The desktop still supports explicitly requested public catalog access and external links.
* One shared execution slot rejects competing work. There is no background retry. The 12 GiB per-tag filter, 100-tag bound, 300 s stream deadline, 8 MiB transfer limit, context bounds and output limits are safeguards, not a prediction of free RAM. Cancellation closes the client stream. Provider-side stop may be unconfirmed. Loading or unloading affects a shared Ollama service. Coordinate that operation first.
* Keep CPU selected during acceptance. Automatic and GPU-preferred are explicit legacy provider requests. They carry no device qualification. No GPU or NPU is independently scheduled here. Model residency, device discovery and optional local PhiVital samples do not prove which device ran a request.
* The v1 Dream Desk directory accepts at most 64 attempts, including failures. Full or damaged history blocks new work. Never remove records to get past this check. Old records omit the optional settings field. New records need a compatible reader. Use a closed-app backup and a separate profile for downgrade testing. Integrity digests detect changes relative to the recorded content. They do not establish authorship or provide encryption.

## Reproduction and review

Use the exact PR revision and record its Git tree. Follow [.github/workflows/windows-office.yml](../.github/workflows/windows-office.yml) on Windows with MSVC, Windows SDK, WebView2, stable Rust, Python 3.12 and Node 22. Keep checkout bytes unchanged. Build the locked evaluator, check worker parity and all nine specialist fixtures, package the worker, set both worker pins from that build, run package-bound tests, then build the unsigned NSIS installer. The installer witness binds the actual checkout, PR head and embedded app and worker separately. Record exact tool versions and release hashes on every build. Floating runner images, Rust stable, NSIS and packaging metadata can change. Byte-for-byte reproduction of the installer is unverified.

For development with Node 22+ and Rust installed, use the following commands from the repository root. The optional browser checks require Playwright Chromium. The live example needs an isolated loopback Ollama service with cloud disabled and both indicated models already present.

```sh
npm ci --ignore-scripts
npm test
npm run build
cargo test --locked --manifest-path src-tauri/Cargo.toml --no-default-features --lib
node scripts/office-native-ui-smoke.mjs
node scripts/cognitive-foundry-smoke.mjs
python3 integrations/sovereign-office/sampling_reference.py
cargo run --locked --manifest-path src-tauri/Cargo.toml --no-default-features --example sovereign_local -- smollm2:135m qwen2.5:0.5b
```

Three [Linux CPU observation files](../integrations/sovereign-office) retain all 18 short samples, provider timings, model pins, replay times, cancellation receipts and structured references. Runs 01 and 02 preceded the shared completion check for ORI. The third includes it. All raw replies replayed exactly. One analyst and one critic turn across the first two runs stopped at their limits. All three roles reported normal stops in run 03. Semantic quality and human decisions remain unverified. Token timings are sensitive to reloads and the very short prompts. Do not extrapolate to WaveLab or compare them to unrelated previous GPU benchmarks.

The sampling feature reuses the MIT PhiBot scientist generator from the pinned archive, with independent seed streams 19 and 20. It fits three fixed-point linear outputs for normalized rate, window and trial count. Training uses 80 full passes on 96 rows. The 24 held-out rows enter scoring only. The comparator is the training mean. Duplicate quantized vectors are checked against the original recipe and R3 partitions during regeneration. With NumPy 2.3.5, add `--regenerate` to the Python check. Use `--checkpoint PATH` to compare the native record. This checks a narrow synthetic approximation. It does not qualify a replacement for the full specialist or measure generalization to independent teachers.

## Remaining work

1. Complete all nine installed gates. Record peak memory, provider placement, recovery and any differences between a clean profile and an upgrade. Investigate any unexplained egress or verification failure before broader use.
2. Add reviewed archival rotation, restoration and migration tests before increasing the history bound. Preserve the old ledger and explicit context selection.
3. Require independent device evidence and measured resource admission before scheduling any accelerator. Keep GPU, NPU, LoRA and QLoRA paths unqualified here.
4. Keep arbitrary code execution, wider repository edits, commits and publication unavailable until separate sandbox and authorization tests exist. Semantic retrieval, general-purpose dataset ingestion and full-model training are outside this candidate.
