# Metamorphosis M08 · Evidence-driven activation review

Working Office → Task inbox → Academy → **Adaptive activation · evidence review only**. Compare two separately pinned M04 formation manifests and select an Academy exercise set under the current desk's curriculum. Use distinct model digests and unambiguous local Ollama tags; both formations must reference the retained transcript for the current profile epoch. **Review activation evidence** reads the private M01 transcript and calls the existing inventory-only native command. It does not call inference or M06 review, apply a configuration, change any evidence, or enter a new authorization state.

## Decision rule (v1)

- Rebuild each canonical M04 manifest against its independently supplied digest, and validate the entire M01 chain, including the native request and finish preimages and deterministic grading. Reject wrong desk, profile, curriculum, corrupt bytes and same-digest pairs. A profile that changed away and back starts a new epoch for this comparison.
- For the selected set, match exact model tag, advertised digest, and ordered curriculum. Display matching results, including failures and withdrawn rows, with their record fingerprints. No observed exact unguided baseline means no support. Any active non-exact or incomplete baseline in this scope blocks a preference for that candidate. Guided answers are visible but cannot qualify; milestones, Dream Desk M07 interpretations and unverified external verdict references do not count.
- Abstain on missing, ambiguous or drifted inventory, unmatched formation transcript references, equal support, or insufficient baseline evidence. Prefer a single supported candidate only for **manual review**. An untested alternative is not a loss, repeated attempts do not add score, and the result applies to this exercise only.
- The inventory is a snapshot of provider-advertised metadata, not a measurement of available memory, loaded model, executable or weight identity. The exercise validates the model under recorded baseline settings, not the formation's optional modules, practical capability, permission, or causal module effects. Nothing automatically activates, runs, saves to a roster, or grants credit.

## Private receipt and replay

Download checks current scope, raw transcript and scoped model observations again and refuses changed results. The versioned review contains only scoped model and evidence fingerprints, limited inventory observations, test outcomes and the decision; it does not carry exam text, model responses, human notes, or original transcript bytes. It remains private. Preserve the exact M01 backup and both original formations separately. Without them the record cannot be independently replayed.

```sh
node scripts/verify-academy-activation.mjs \
  a.phigenome PIN_A b.phigenome PIN_B transcript.json review.json REVIEW_PIN "Agent 01"
```

The verifier consumes exact source bytes and the recorded scoped inventory observations, and returns byte-identical review JSON only if reconstruction matches. Receive pins separately; hashes establish integrity, not authentication. Offline replay does not attest that the recorded inventory was truthful or still current.

## Qualification

Automated fixtures cover exact baseline preference, ties, wrong scopes and digests, ambiguous or missing inventory, changed profiles, failed and withdrawn evidence, guided-only evidence and deterministic fresh-process replay. The Chromium desktop bundle smoke uses synthetic Tauri IPC, checks exported evidence and refuses a stale download, with no new inference call or storage write. The public Pages build excludes the private UI and receipt schema. Windows WebView/file picking and live Ollama inventory remain field checks, not claimed results.

On WaveLab after installing a reviewed build: open this panel with two existing pinned formations and a retained M01 archive for a single desk, review and download, then replay separately. Verify one known unsuitable or stale pin is refused and the roster, Dream Desk history and transcript stay unchanged. No inference is required for this check.

M09 is separate: do not interpret this review as support for changing architecture or granting authority.
