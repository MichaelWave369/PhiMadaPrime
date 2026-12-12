# Sovereign Office · baseline and integration decisions

Inspected main at [0a3480d](https://github.com/MichaelWave369/PhiMadaPrime/tree/0a3480dad6b40e30c4c0bd5f126750de8502cb68). Tree 1cd006a38f4b2ad9fe11de43dee089000d42dc39 also matches the last reviewed PR head b0e996c. No GitHub Releases were listed. Delivery has used expiring, unsigned Actions artifacts. A version string of 0.1.0 covers several different binaries. Verify the NSIS payload separately from the standalone executable.

## What was already connected

| History on main | Source and observed scope | Field gap at intake |
| --- | --- | --- |
| #67–68 | Tauri 2 / WebView2, Rust, React and Vite. Native Ollama generation has role checks, stop reasons and limits. Pages has no native IPC. | Startup calls GitHub for the public catalog even on desktop. Planning buffers the entire response. |
| #69–71 | Native worker, pinned PhiBot models, GGUF picker, Office admission, registry and telemetry. | File discovery cannot imply a runnable model. CPU is the conservative default. Provider placement and GPU telemetry lack independent attribution. |
| #72–73 | Paired Monday Local, personality experiments, ORI event ledger, backup and interpretation. | Private pairing and memory access require their own consent. No live paired endpoint checked. |
| #74 | Round Table supports ORI prompts, paired Monday and the Foundry worker. It reserves each participant turn, records evidence and replays without reissuing. | Requires several manual steps to compare two installed models and route a critique. |
| #75–76 | Workforce can produce an approved, bounded document in local custody with a separate verifier. | A documentation pilot does not establish general repository access or permission to run tests on an arbitrary checkout. |
| #77 | A pinned PhiScientist candidate, Linux replay and Windows comparison/rollback controls. | Native desk reviews existing research. No Windows training demonstrated. |
| #78–79 | Bounded Markdown, raw text, local start/finish records, manual Round Table handoff, readable tabs. | Session IDs group proposals, but no prior turns enter the prompt. The v1 directory holds 64 attempts. |
| #80–88 | Staged Xi integrations and synthetic exercises. | No private room access, live transport or sending authority. Excluded from field diagnostics. |
| #89–93 | Native FT-0 receipt, independent replay, Atlas intake and frozen decision rule. | These support bounded experiments. They cannot certify unrelated hypotheses. |

The [R4 field note](first-office-first-shift.md) contains earlier R3 installed evidence. It cannot qualify a rebuilt installer. Baseline Linux runs on this audit checkout passed 638 JS tests, a production frontend build and 74 Rust library tests with 10 opt-in cases ignored. No WaveLab disk, model, hardware, private history or process was accessed.

## Ecosystem reviewed

The links pin the specific source or contract inspected. Review depth was the project overview, file inventory where accessible, and the named integration surface. Sibling suites were not rerun.

| Source | Maturity, existing integration or required work |
| --- | --- |
| [phibot · cd5c5f5c](https://github.com/MichaelWave369/phibot/blob/cd5c5f5c406e5788b8ad9fa34ab20aeaab4353bd/model-foundry/README.md) | First Canvas trains small structured specialists. The bundled CPU worker and nine manifests are already pinned. Keep promotion separate from evaluation. |
| [Agentora · 90cc2dc0](https://github.com/MichaelWave369/Agentora/blob/90cc2dc02af881ac9af9936cbca0ef1a3846e3bf/docs/FLEET_R03_VERIFICATION_INTAKE.md) | The R0.3 intake validates a file for review. Reuse the handoff and require separate approval for publication. |
| [PhiGenesis · 0ea4c24a](https://github.com/MichaelWave369/PhiGenesis/blob/0ea4c24a3b0961fccf7d38cf2d8445e24df391bc/runtime/cycle3/session.mjs) | Cycle 3 has a single local writer. Reuse reservation and replay semantics in the native ledgers. No background RPC. |
| [PhiMemory9 · d6e5ab1b](https://github.com/MichaelWave369/PhiMemory9/blob/d6e5ab1bead458d9af37636d2e81782bf4314276/docs/LIVING_MEMORY_V1.md) | Living Memory v1 is a synthetic proof with production on hold. Keep ORI, sessions and user preferences separate. No automatic memory import. |
| [PhiTriBrain369 · d3fc40f5](https://github.com/MichaelWave369/PhiTriBrain369/blob/d3fc40f51c29d3e13db2d9bea2fcfb6c96375fda/docs/OPERATOR_BRIDGE.md) | Allowlisted offline snapshots already support operator review. Preserve the difference between a source and its interpretation. |
| [PhiVital369 · c15469f9](https://github.com/MichaelWave369/PhiVital369/blob/c15469f9a08945d25e90e644aa14ac1f8eaede85/docs/API.md) | An opt-in loopback adapter already checks observation class and freshness. Missing telemetry stays unknown. Never forward the token to a model. |
| [PhiServe · 9c341cdb](https://github.com/MichaelWave369/PhiServe/blob/9c341cdb9dc24a590e78ca0e51a44a958b2844f7/src/phiserve/hardware_advisor.py) | The R15 advisor reads hardware evidence. Keep status read-only and GGUF registration separate from a runnable backend. |
| [PhiGPU · 98617e50](https://github.com/MichaelWave369/PhiGPU/blob/98617e506fdc58ab024bfd2cefd2835b8c2c55d2/docs/h01-windows-inventory.md) | Windows PCI inventory is discovery only. Require actual workload and baseline receipts before routing to a device. |
| [Vibe · 9bcfa4cb](https://github.com/MichaelWave369/Vibe/blob/9bcfa4cb7d89ba584dfca25276c4f5c72c1c9dd7/docs/muse_integration_contract.md) | Versioned verification reports can be referenced in Round Table. Intent verification gives no repository authority. |
| [PhiKernel · 6f2c21eb](https://github.com/MichaelWave369/PhiKernel/blob/6f2c21eb14b4244823da620a7d845a5bc2a17ab3/native/tools/admission.py) | The offline contribution gate does not grant execution. No Windows runtime dependency. |
| [PhiOS · 883a97a1](https://github.com/MichaelWave369/PhiOS/blob/883a97a1797ab05ccfda866a2872a9a548a5eca6/docs/PHIOS_VIBE_NATIVE_PRE_ADMISSION.md) | Pre-admission uses the host authority context. Keep the Windows desktop independent of the Linux host. |
| [XiPhiOmega · 6d9266b4](https://github.com/MichaelWave369/XiPhiOmega/blob/6d9266b4d19ee69639f89c497e0ff741f84eeaf3/research/first-witness-handoff/verify-witness.py) | A separate bounded certificate reader demonstrates data-only verification. Do not execute a submitted producer to verify a result. |
| ORI | Exact repository lookup unavailable. Inspect [native ORI](../src-tauri/src/ori_memory.rs) and its [operation notes](first-office-operation-ori.md). ORION-Prime is a different project. |
| PhiEpisteme | Exact repository lookup unavailable. The [integrated source](../integrations/episteme) is present and has independent Python checks. |
| JoyVein369 | Exact slug lookup and name search did not locate a canonical broker. No permission or identity services assumed. |

## Shortest path to useful evidence

Keep the existing desktop and test a single local request from startup to replay. Check streaming, cancellation, retained preferences, selected prior context, two distinct model digests and a structured critique. Exercise the exact worker and compare installed hashes with the NSIS witness. Repeat under external network isolation. Record unknowns independently for each gate. The Windows field run is the deciding evidence.
