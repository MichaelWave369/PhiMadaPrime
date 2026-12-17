# Operation IronBridge — IB02 offline dashboard candidate

**Base:** PhiMadaPrime main a6b579c169cbd89945054877590274470d34e5c2, merged IB01 #151. Controlling source: Operation IronBridge v0.1 and its IB02 ladder entry. Scope: local implementation and testing only. Draft publication and ensuing existing hosted CI require a separate IB02 decision. No live WaveLab telemetry, runner registration, repository changes outside this patch, manual workflows, production execution, or IB03.

## What the dashboard proves

- In the native Office, enable Working Office and open **Mission Board → IronBridge · offline rehearsal**. Opening the panel does not read storage, call native commands or replay a case. Pages removes the complete feature chunk, not just the label. This mount is a UI boundary, not an execution authorization mechanism.
- Choose a fixed fixture and explicitly preview it. Preview evaluates only the initial policy event. Review the fixture resource sample, budget, exact source/plan/trace revisions, and hold reasons. No hardware is inspected. CPU success, restart after a simulated reservation, and public-target refusal are published IB01 cases, not new observations.
- Explicitly replay to check the full trace against its exact recorded chain head. The bundled IB01 vector file must match its reviewed raw SHA-256, the policy fingerprint and the selected canonical trace digest. Outcomes are inert text. No runtime trust is derived from them; no ANC reward is issued and the Xi reference is inert.
- Reset clears current preview and pending results. Closing the panel, leaving the board, turning Working Office off or changing its session revision drops the view. Cold reload starts blank, and an explicit fresh rehearsal reconstructs the same hash. An unresolved simulated reservation is still shown as unresolved and cannot resume. No state persists, and no file store, local storage writes, network or IPC are added by the dashboard. A separate grant is needed for any persistence design.

## Verification and next decision

Run the new dashboard tests, all Node tests, both frontend builds, the built Chromium smoke once in the synthetic native wrapper, then again against Pages with the same wrapper. Check Pages output for absence of IronBridge schema strings, vector pin and panel label. The browser test checks no fixture IPC/store writes, reset during async work, explicit replay, identical clean reload and Office gating. These prove the built frontend, not WebView2 or a live native runtime.

For later WaveLab verification, use an independently identified, separately approved Windows artifact and an isolated test profile. Repeat explicit preview/replay/reset, turn Working Office off, then relaunch to verify no view is restored automatically. Do not activate a runner or any hardware adapter. Native Windows and hosted CI for this candidate remain untested at local handoff.

**Draft PR proposal:** IronBridge IB02: native-only offline fixture dashboard. Review the precise two-file mount and pure IB01 vector reuse, verify test results, and leave all workflows, XI, payroll, scheduler and admission unchanged. IB03 and live activation remain on hold.
