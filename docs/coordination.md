# Autonomous Office · Rung 08 · Workforce coordination

Open Working Office → Task inbox → Mission prep → Project board. The board covers the twelve Project 001 requirements briefs in four parallel groups. Their common objective is to assess the feasibility of shared local inference with isolated contexts. No group is required to finish before another starts.

![Synthetic board showing one waiting assignment and a hold in an expanded dialog](coordination.jpg)

## From assignment to sponsor review

1. Inspect the proposed specialties and the original briefs in [Mission prep](mission-prep.md). The board uses saved names for assigned tasks. New assignments and shift execution remain separate operator actions.
2. Choose **Check project evidence** to refresh the inbox and recover associated local review records. Open an existing desk task to read its Activity and prepare an excerpt for another desk. Use the [peer review procedure](peer-review.md) to inspect, challenge and correct work. No model calls occur during the check.
3. Each exact assignment needs one linked reply. Each recognized handoff or correction referencing that assignment must have one reply and pass its record checks. This includes archived or held dependencies, which block readiness. The dashboard checks structured references rather than inferring dependencies from free text. Unrelated tasks and unrecognized text are outside its scope.
4. At least one fresh cross-desk review must show a different model digest for each source. This is a conservative dashboard rule. It cannot establish independent reasoning, technical correctness or coverage of later revisions. Inspect the original passages, peer challenges, corrected text, unresolved questions and proposed experiments manually. The dashboard retains only references and fingerprints from the evidence check.
5. Record a short sponsor reason and choose Hold, Request revisions or Approve synthesis plan. The last option requires twelve ready rows. A second evidence check must match the first. No decision creates work, approves a benchmark, changes authority or advances the project. Requests for revision require a separate manual handoff.

The latest decision replaces one unsigned plaintext note in WebView local storage under phimada.project001.decision.v1. Keep secrets out of it. After rechecking, a different inbox head labels the old note stale. This is a planning aid, not an authenticated signature or durable audit log. Preserve formal decisions separately.

## Independent WaveLab procedure

Keep the [nine acceptance gates](working-office.md) open. With backups and a disposable Windows profile, verify the installer hashes and read-only startup. Enable Working Office. Do not assign real work or run inference.

* Inspect the empty board and verify all twelve names, proposed roles and four groups. Check evidence. Confirm zero ready, no new inbox entries, no provider activity and disabled synthesis approval even after entering a reason.
* Save a synthetic hold. Restart, re-enable Working Office and recheck. Verify the hold and matching status. Add an unrelated synthetic task without running it. Recheck and verify stale status. Confirm no project assignment was created.
* In an isolated source checkout, run node --test tests/coordination.test.mjs for the twelve-pair fixture and negative cases. Run npm run build followed by node scripts/mission-smoke.mjs for mock navigation, hold, handoff privacy and compact layout. These simulations do not qualify native evidence recovery.
* Record UTC, version, screenshots, unexpected effects and unknowns. Preserve test evidence and follow the existing rollback procedure on discrepancies. Leave real Project 001 closed.
