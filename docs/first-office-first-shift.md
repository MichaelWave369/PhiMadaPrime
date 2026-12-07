# First Office R4.0 · Operation First Shift

## Installed-build qualification (WaveLab, December 7, 2026 UTC)

The Windows app reports **0.1.0**. [Actions run 47864506624](https://github.com/MichaelWave369/PhiMadaPrime/actions/runs/47864506624)
actually checked out GitHub's test merge `70ffd7906fa15f285b08fc5b25eeb625c78a067e`,
not the PR head `330f95430f46d01eafbe0e52c508bed3bdc0ef25` advertised in artifact
metadata. Both have the exact same tree `e1137c1def03dc8017b91bc5a67f386f0fb598fc`,
independently checked with Git. The R4 artifact now records its actual checkout,
tree, installer, and both standalone and bundled app digests.
The local ZIP matched GitHub's artifact SHA-256, the extracted NSIS installer
matched the ZIP member, and both installed executables matched the actual
installer payload members (7-Zip streaming extraction, no execution). The
standalone app in the same ZIP **does not** have the same hash, even though its
size matches the installer build. The cause of that standalone-byte difference
is not required for, or established by, the NSIS payload match.

| Item | SHA-256 |
| --- | --- |
| Download ZIP | `af85367284dd009028ef8e64d6e388a43f81ab858f49f745b0fcfa38495f9e97` |
| NSIS installer | `0b5a1ca1b1e416f22c663c15f66d5ca2625242b4c0f4f2d0bc1a67b0aaf174e3` |
| Installed PhiMadaPrime.exe / NSIS payload | `7823a2951abf80f27f288344c2b12555c020f3b4924f6e084a5d49909eec20c9` |
| Installed Foundry worker / NSIS payload | `c4f5d0120380dea5f0321c66cbaadf77293db8472c621e58144b7157ea2e53ff` |

R1.3 [#71](https://github.com/MichaelWave369/PhiMadaPrime/pull/71), R1.4 [#72](https://github.com/MichaelWave369/PhiMadaPrime/pull/72), R1.5 [#73](https://github.com/MichaelWave369/PhiMadaPrime/pull/73), R1.6 [#74](https://github.com/MichaelWave369/PhiMadaPrime/pull/74), and R2.0 [#75](https://github.com/MichaelWave369/PhiMadaPrime/pull/75) are ancestors of the installer source. R3.0 [#77](https://github.com/MichaelWave369/PhiMadaPrime/pull/77) was built from a test merge with the same tree as the reviewed head before the merge at `6d881b7`. Ancestry plus payload verification establishes installation, not operational acceptance.

| Subsystem | Implementation / install | WaveLab test and current boundary |
| --- | --- | --- |
| Dream Desk R3 | Installed native Rust desk | Operator witnessed a real BrainC planning result with `qwen3:4b`: stop, 1,021/4,096 tokens. No independent timings for this exact UI run. |
| Native Model Registry R1.3 | Installed; local discovery/registration implemented | Direct Ollama identity and Foundry catalog confirmed. Full registry refresh, GGUF picker, persist/reopen not rerun through Windows UI. |
| Nine PhiBots R1.3 | Installed pinned Rust CPU worker | **9/9 passed** using each built-in example; unauthorized worker operation refused. Direct installed worker protocol, not nine UI runs. |
| Monday Local R1.4 | Installed native desk | Current paired endpoint/private memory not tested; connection and operation unconfirmed. |
| Personality Research Lab R1.4 | Installed, versioned MPFB and blind review | No WaveLab cohort run, score or promotion. |
| ORI R1.5 | Installed native ledger and Memory Gate | Existing regression evidence; no live private ledger accessed or modified, no installed field run. |
| Round Table R1.6 | Installed native review bus | Previous synthetic adapter and recovery trials do not establish current WaveLab collaboration. |
| Workforce R2.0 | Installed bounded review workflow | Historical separately approved docs pilot, not new permission. No WaveLab execution, repository mutation, merge or deployment. |
| Cognitive Foundry R3.0 | Installed native review desk; archived research evidence verified in R3 CI | No WaveLab selection/rollback or training. Windows is a review surface, not the portable Linux trainer. |

## Observed hardware bench (one cold-from-residency trial per mode)

Windows 11 25H2 build 26200.9974 (Core), Intel Core Ultra 9 285K,
RTX 5070, NVIDIA driver 610.88, 12,227 MiB NVIDIA-reported capacity,
32,984,876 KiB Windows-visible RAM; Ollama 0.40.21. Fixed local `qwen3:4b`,
same synthetic prompt, seed 369, 2,048 context, temperature zero, thinking
disabled, cap 64. All three hit the cap, so this is throughput evidence,
not a completion/quality benchmark.

| Requested mode | Provider load | Generation | Generated tok/s | Provider model VRAM | Sampled total GPU increase | Sampled system RAM increase |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| CPU (`num_gpu=0`) | 1,548.85 ms | 2,548.75 ms | 25.11 | 0 B | 0 MiB | 2,787.61 MiB |
| Automatic (omitted) | 2,543.58 ms | 373.63 ms | 171.29 | 2,876,160,081 B | 2,909 MiB | 827.64 MiB |
| GPU preferred (`num_gpu=99`) | 1,880.47 ms | 359.58 ms | 177.99 | 2,876,160,081 B | 2,909 MiB | 884.77 MiB |

These were **direct localhost Ollama requests**, not R4 IPC trials. NVIDIA
sampling corroborated GPU memory and activity on the latter two; measured RAM
and GPU increases are whole-system/device peaks, not exclusive model allocations.
Ollama-reported placement is a residency snapshot, not a per-layer trace.
Manifest digest was observed, not a full hash of the model weights. Operating
system file caches were not flushed. Automatic chose GPU for this model; the
single measurement cannot establish GPU preferred as faster.

[Machine-readable observations](../integrations/first-shift/wavelab-r30-field.v1.json) ·
[Bounded Ollama benchmark](../integrations/first-shift/Test-OllamaDeviceModes.ps1) ·
[Installed Foundry fixture](../integrations/first-shift/Test-InstalledFoundry.ps1) ·
[Ollama timing fields](https://docs.ollama.com/api/generate) and
[residency fields](https://docs.ollama.com/api/ps).

## R4 correction and limits

Dream Desk keeps the exact UTF-8 response and shows a separate bounded, link-free
Markdown preview (headings, emphasis, fenced/inline code, lists and pipe tables).
HTML, URL and image strings do not create active elements. The app does not
parse or execute the proposal. Existing Office admission still controls the
single local inference slot. CPU remains the default; Automatic omits the
layer option; GPU preferred requests offload without guaranteeing it. Generation
timing and token counts are provider observations. Matching /api/ps residency is
optional and is never treated as independent device verification. A provider may
keep an R4 model resident for up to the requested three seconds.

Private history uses the native local profile and the existing Continuum digest
and ORI bounded, no-overwrite storage primitives. Separate session and request
identities, immutable start/finish records, hash bindings and duplicate refusal
cover up to 64 attempts in one profile. A crash before the finish is in custody
is reported as unconfirmed; it never starts the model again. JSON export writes a
new, explicitly chosen file, not a public upload. It contains sensitive text if
the user entered it. No import into memory, migration of older transient output,
encryption at rest, automatic pruning, or cross-profile restore is implemented.
Checksums do not authenticate a receipt against someone who can rewrite the
whole local profile. Reopening a session groups its requests; it does not add
earlier conversations to the next model prompt.

The explicit **Stage review draft only** button puts the operator-entered
objective and a hash of the saved Dream receipt in a Round Table session. It does
not forward raw model text, run a participant, or authorize repository work.
Repeating the exact handoff reopens the same draft; changing its scope is
refused. Use the existing Round Table controls to request a specialist and
review its evidence, with each actual runtime individually attributed.

PhiServe's supervised GGUF benchmark is a separate opt-in backend; PhiStream is
a bounded research runtime and not this Qwen GGUF provider. PhiGPU can supply
read-only inventory but not runtime dispatch proof. PhiVital369 already has a
separate observation adapter; synthetic or imported readings are not promoted
to host measurements. PhiGenesis live session RPC was not added; the available
local ORI/Continuum custody primitives are reused without writing ORI experience
records. No services, dependencies or models were installed on WaveLab.

## Synthetic first mission

The isolated mission uses a saved synthetic Dream response and a clearly labeled
synthetic critique, then exercises the real, pinned PhiEngineer worker in Round
Table. It records an evidence review and advisory plan plus a hash-bound export.
A child process reserves a test turn, exits before any provider call, and a
fresh read records interruption and refuses the exact retry. The Windows CI
bundle is configured to retain the mission receipt and review packet. The local
Linux run passed with the pinned Rust specialist and produced a
[mission receipt](../integrations/first-shift/linux-fixture-mission-receipt.json)
and [review packet](../integrations/first-shift/linux-fixture-review-packet.json).
Their binding was also independently recomputed. It covers one synthetic
mission; its timestamped history hashes are not cross-host byte invariants. This is
not evidence of a live WaveLab Monday/ORI round trip or repository authority.

## Windows field follow-up from the new installer

Use an isolated test profile and a synthetic objective. Check that a three-column
table and a fenced code block render and that raw text remains byte-identifiable.
Try the three inference choices, compare provider timing and residency to the
short benchmark, restart and reopen the request without regenerating, and export
it to a new local filename. Stage an explicitly written review in Round Table,
use a supported specialist's published synthetic brief, review the artifact, and
verify a second handoff does not create another session. Interrupt only the test
case, then reopen and confirm no request is re-executed. Repeat the installed
matrix where endpoints and permissions are available. Do not open private memory,
benchmark real conversations, or use any production repo for the fixture. Neither
a new package nor the fixture is a substitute for installed field acceptance.
