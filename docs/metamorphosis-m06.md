# M06 · Temporary multi-model formations

Baseline: M05 merge `0046dc740b665342fe7e2e22104874111a350535`.

This rung provides a **review-only** formation: two distinct model configurations on one unchanged desk profile, with proposer and challenger seats. It does not simulate a response or claim either seat is available. A seat is a plan for a possible future review, not a worker or a grant.

1. In private Desk Academy, export two M04 formation files for the same desk/profile using different advertised model digests. Retain each separately communicated packet digest.
2. Open **Temporary multi-model formation**. Select the proposer and challenger files, enter both digests, choose 1, 5 or 15 minutes, and preview. Reordering seats changes the plan digest. Two names for the same digest do not qualify.
3. Open and close a temporary review. At the deadline the review expires even if a close action arrives late. The review uses the earlier deadline from elapsed wall time and monotonic time. Clock regression closes the review without claiming completion. Leaving Academy or restarting discards the in-memory session; imported formations cannot restore it.
4. Export the optional terminal `.phiensemble` review record. It includes the canonical plan, each exact M04 digest, ordered module pins, a terminal reason, and UI-clock observations. Preserve the two pinned source files separately. The record is unsigned; its SHA-256 over canonical `[schema, body]` detects changes against a retained digest but does not authenticate the operator or attest hardware, runtime, or external timing.

No M01 transcript bodies, M03 verdicts, context sharing, qualifications, approvals, model checks, inference, dispatch, storage writes, or roster changes. Model labels and fingerprints remain private by default. The panel is excluded from public Pages. Tests use synthetic manifests and Chromium with mocked native IPC, not Windows field verification. Live composition and M07 are outside this rung.
