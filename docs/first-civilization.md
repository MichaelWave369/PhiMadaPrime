# Operation First Civilization · 00 · Archaeology

Base `c5b73cfea7c1c63f5cae1a3279ae583c7bb73ceb` includes First Worktree (#99). Baseline on Linux with Node and the no-default-feature Rust library ran 644 JavaScript tests and 102 Rust tests successfully, with ten Rust cases ignored. The starting version is 0.5.0. This change retains the application identifier, profile keys, permissions and installed data formats.

## Local ownership

| Owner | Repository evidence and existing tests | Decision |
| --- | --- | --- |
| Office | src/main.jsx, src/team-desk.jsx, src/desk-inbox.jsx, scripts/office-native-ui-smoke.mjs | Reuse the twelve cards, inbox, room navigation, project inspector and current Working Office switch. |
| Identity | src/fleet.mjs and tests/fleet.test.mjs | The twelve requested projects exactly match FLAGSHIPS in order, including BTM, FieldConstellation, RacetoOblivion and SparkTheSubstrate. Use those as reference projects. Keep current floor stations independent. |
| World | src/trust-world.mjs, src/trust-world.jsx, tests/trust-world.test.mjs | Keep ten scenario agents, four seeded scenarios and both policy modes reproducible. Credits, hostile proposals and audit events are simulation data. No desk bindings or runtime effects. |
| Memory and personality | src-tauri/src/ori_memory.rs, office_monday.rs and integrations/monday-local | Retain ORI records and Monday research as separate native systems. No social writes into either store. |
| Research | src-tauri/src/episteme.rs and integrations/episteme | Preserve FT-0 verification and independent reader. No simulation claim can satisfy research review. |
| Execution | src-tauri/src/working_office.rs, worktree.rs, office_registry.rs and office_admission.rs | Native code owns authority, admission and receipts. UI preference writes and fictional state confer no access. |

The exact standalone repository names PhiWorld, ORI, Monday-Local, PhiEpisteme and JoyVein369 returned NOT_FOUND with this access. The first four have local counterparts above. JoyVein integration remains unresolved. PhiWorldForge is a different project.

## External reuse matrix

Inspected the linked main trees and README introductions on 2026-12-13 UTC. Each link identifies the Git tree object via the GitHub API. Source and regression paths were checked for existence. Maturity is upstream's reported scope. No external tests, hardware or interoperability were qualified here.

| Repository and tree | Scope | Source or contract | Test or CI entry | Boundary and open risk |
| --- | --- | --- | --- | --- |
| [PhiStream · 3dbffe98](https://api.github.com/repos/MichaelWave369/PhiStream/git/trees/3dbffe98092bb17843c6ed3d4ff6b129c71a7436?recursive=1) | Experimental tiered inference advisor | `phistream/advisor.py` | `tests/test_transfer_lab.py` | Registry metadata only. Require backend-specific evidence before admission. |
| [PhiMemory9 · d6e5ab1b](https://api.github.com/repos/MichaelWave369/PhiMemory9/git/trees/d6e5ab1bead458d9af37636d2e81782bf4314276?recursive=1) | Synthetic persistence and retrieval | `docs/LIVING_MEMORY_V1.md` | `tests/test_retrieval.py` | Explore a separate fiction namespace. Never mix with work receipts. |
| [PhiGenesis · 0ea4c24a](https://api.github.com/repos/MichaelWave369/PhiGenesis/git/trees/0ea4c24a3b0961fccf7d38cf2d8445e24df391bc?recursive=1) | Experimental selection | `experiments/absent-architect-e0.mjs` | `tests/test_selection.py` | Offline scenarios only. Learned behavior cannot authorize work. |
| [phibot · cd5c5f5c](https://api.github.com/repos/MichaelWave369/phibot/git/trees/cd5c5f5c406e5788b8ad9fa34ab20aeaab4353bd?recursive=1) | Governed agent service and Foundry | `model-foundry/foundry.py` | `model-foundry/tests/observatory_smoke.py` | Retain pinned specialist gates. A worker portrait is no model qualification. |
| [PhiTriBrain369 · d3fc40f5](https://api.github.com/repos/MichaelWave369/PhiTriBrain369/git/trees/d3fc40f51c29d3e13db2d9bea2fcfb6c96375fda?recursive=1) | Local knowledge ledger | `docs/EVIDENCE_RETRIEVAL.md` | `tests/test_evidence.py` | Link evidence IDs after schema review. Never import fiction as evidence. |
| [PhiVital369 · c15469f9](https://api.github.com/repos/MichaelWave369/PhiVital369/git/trees/c15469f9a08945d25e90e644aa14ac1f8eaede85?recursive=1) | Rust physiology research | `crates/phivital-adapters/src/lib.rs` | `crates/phivital-engine/tests/regressions.rs` | Consider read-only measurements. Fictional energy is independent. |
| [PhiServe · 9c341cdb](https://api.github.com/repos/MichaelWave369/PhiServe/git/trees/9c341cdb9dc24a590e78ca0e51a44a958b2844f7?recursive=1) | Local serving runtime | `docs/BROWSER_BRIDGE.md` | `tests/test_acceptance.py` | Keep explicit provider activation. No automatic probing. |
| [Agentora · 90cc2dc0](https://api.github.com/repos/MichaelWave369/Agentora/git/trees/90cc2dc02af881ac9af9936cbca0ef1a3846e3bf?recursive=1) | Agent operating studio | `docs/AGENT_EXCHANGE_DURABLE_R2.md` | `scripts/causal_convergence_r4.test.mjs` | Owns fleet execution policy. Only reviewed packets may cross. |
| [PhiAgentOS · 00258771](https://api.github.com/repos/MichaelWave369/PhiAgentOS/git/trees/002587713ceb2bfd9c7bf2858f637d80bc40f6cb?recursive=1) | Experimental citizen kernel | `src/kernel.rs` | `.github/workflows/ci.yml` | Compare identity formats first. No second scheduler. |
| [Vibe · 9bcfa4cb](https://api.github.com/repos/MichaelWave369/Vibe/git/trees/9bcfa4cb7d89ba584dfca25276c4f5c72c1c9dd7?recursive=1) | Intent language and verifier | `docs/muse_integration_contract.md` | `vibe/tests/test_verifier.py` | Typed proposals only. Dialogue is never a command. |
| [PhiOS · 883a97a1](https://api.github.com/repos/MichaelWave369/PhiOS/git/trees/883a97a1797ab05ccfda866a2872a9a548a5eca6?recursive=1) | OS integration research | `docs/AGENTORA_WRITEBACK_R4A.md` | `tests/test_vibe_native_admission.py` | Keep OS permissions outside simulation. No writeback. |
| [PhiGPU · 98617e50](https://api.github.com/repos/MichaelWave369/PhiGPU/git/trees/98617e506fdc58ab024bfd2cefd2835b8c2c55d2?recursive=1) | Experimental device work | `docs/evidence.md` | `tests/bar.rs` | Require independent device measurements. No inferred acceleration. |
| [PhiInfinitum · d868819f](https://api.github.com/repos/MichaelWave369/PhiInfinitum/git/trees/d868819f5eee7c2fe0a083d5b83e8d5ee899733e?recursive=1) | First Formation candidate | `src/benchmark.js` | `scripts/browser-smoke.mjs` | Optional isolated experiment. No routing claims. |
| [PhiRepoNerve · 58ca0778](https://api.github.com/repos/MichaelWave369/PhiRepoNerve/git/trees/58ca0778db8ecccb1843afe0c35f4b0acf5d15c4?recursive=1) | Fleet observation feed | `phireponerve/api.py` | `tests/test_capsid.py` | Use existing read-only feed. Preserve freshness and unavailable states. |
| [focusbridge21 · a0e8f590](https://api.github.com/repos/MichaelWave369/focusbridge21/git/trees/a0e8f5900502ae7e8122b35c263886831145e88a?recursive=1) | Audio and guided sessions | `docs/AUDIO_COCKPIT_ROADMAP.md` | `tests/audio-engine.test.mjs` | Review audio patterns only. No borrowed media or automatic playback. |
| [PhiTrip · 2ae1d67b](https://api.github.com/repos/MichaelWave369/PhiTrip/git/trees/2ae1d67b3fdfae4b877e3242f82aebc87f9d04f5?recursive=1) | Native procedural visuals | `src/audio_capture.cpp` | `tests/audio-endpoint.cpp` | Potential director effects. Never auto-capture audio. |
| [PhiChord · cfc658fc](https://api.github.com/repos/MichaelWave369/PhiChord/git/trees/cfc658fcb76797893e5284fd361a2fd70f387d14?recursive=1) | Harmonic workstation | `src/SeedFoundry.jsx` | `scripts/smoke.mjs` | Candidate for explicit licensed ambience exports. |
| [xi-vessel-bridge · 3aa974c5](https://api.github.com/repos/MichaelWave369/xi-vessel-bridge/git/trees/3aa974c57747c4d964fe3cf71197f149e0fcaa40?recursive=1) | Protocol seed | `docs/CONFORMANCE.md` | `tests/test_xi_wal_snapshot.py` | Keep observer data private. No character posting or private context reuse. |
| [PhiWorldForge · 34b68036](https://api.github.com/repos/MichaelWave369/PhiWorldForge/git/trees/34b68036278bf06f0913b99f61c6a26867855aad?recursive=1) | Portable scene tooling | `docs/SCENE_FORMAT.md` | `tests/test_core.py` | Possible future scene interchange. No second renderer needed. |

## Architecture and asset inventory

The presentation layer selects a floor and emits existing user navigation events. Identity resolves stable IDs to current local profile slots. Later simulation time, movement, social history and director replay should consume a separate versioned fictional event stream with no native command channel. Only sanitized, already-observed Office status may flow into scenes. Real assignments stay in the existing explicit UI. A replay must never dispatch a job.

The owner supplied the Gemini-generated 1152×864 floor and four 1024×1024 sheets via the original office request. Commit a89f8bb imported them. Preserve source bytes and SVG clip paths in src/office-team.jsx. No additional rights or independent third-party license verification are asserted. The earlier pixel office is recoverable at `27f6709a10fbecf2926a06ad640247bd41ff3818` in src/main.jsx, office.css, living.css and coverage.css.

```
c8eb4eefdca6ffad1ce0974016b030cdf1c66618d5a4573496090c512ab05c0c  src/assets/office/floor.jpg
3b95633f2e79aae3aa4fcda3ec4308d46d6c915580d0e6c468288f0ca9458640  src/assets/office/team-1.jpg
b6f53b4c6bec09e17febf91b4237436c49fb3e4fd1d0c4558247c718a78a1311  src/assets/office/team-2.jpg
a028bca61ffecf1b403e8345d2f707b1b0c2893e82688bcb6fd522495ddbbcb4  src/assets/office/team-3.jpg
3a609e7cb884770d8fbeb9e7296650ad2ae0b1dfff0652bc0d6023a6e4738075  src/assets/office/team-4.jpg
```

## Continuity

Current work starts with the theme registry and worker identities. Keep Rungs 03–10 separate. Require isolated WaveLab verification, all nine gates and the six workflows in [Working Office](working-office.md). No merge, installer promotion or automatic profile migration.
