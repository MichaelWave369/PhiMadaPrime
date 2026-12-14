# Autonomous Office · Rung 12 · Operation Aptitude

Open Working Office → Task inbox → Mission prep → Open Aptitude. Each of the twelve desks has one specialty question. Compare two local models on the same desk before considering a future assignment. Project 001 stays idle.

![Synthetic scoring example in an expanded test dialog](aptitude.jpg)

## How to interpret results

The native layer builds the question without the rubric. Both models receive the same profile fingerprint, question and [First Breath settings and resource checks](first-breath.md). Each live attempt requires separate approval. Budget 24 of 64 shared history slots for a complete two-model comparison. Failed attempts may consume slots. Preserve existing records and stop if capacity is insufficient.

Select a model and desk, choose **Compare saved answers**, select a second fingerprint and choose **Read saved pair**. This reads the latest attempt by model name for each desk. A failed attempt, changed profile, stale model fingerprint or inconsistent receipt blocks comparison. Refresh the model inventory after changing installed models.

Read A and B as untrusted text. Order is randomized and metadata is hidden. Style, self-identification or prior knowledge can compromise blinding. Give 0 for incorrect or missing, 1 for partial and 2 for correct on each criterion. **Save scores and reveal** checks receipts again and shows the names, timings and gaps. Reopening the same pair restores the original order. The private report omits response text. The app keeps scores in local web storage keyed by both finish hashes. Use a single window. Clearing storage loses scores and local edits can invalidate them. These are unsigned human observations. One sample cannot qualify a worker, promote a model or authorize dispatch.

## Independent WaveLab checks

1. Keep [all nine gates and rollback instructions](working-office.md) in scope. Verify hashes and backups. Use a disposable Windows account. Record UTC, inbox head and history count. Leave real projects alone.
2. Run npm ci, npm run build, node --test tests/aptitude.test.mjs and node scripts/aptitude-smoke.mjs with Playwright Chromium installed. Confirm stale history rejection and synthetic reversal replay. Keep fixture results separate from native evidence.
3. In the candidate, explicitly check local Ollama. Preview and discard a test. Confirm history and inbox are unchanged and missing pairs refuse comparison. Stop here unless separately authorized for live inference.
4. Only with approval, run one test per distinct model on the same desk. Record both receipt hashes privately. Verify identical questions and settings, distinct sessions and normal stops. Check that incomplete marks block reveal. Save all eight marks, reopen in reverse selection order and confirm the same totals without more generation.
5. Change the disposable profile name and confirm comparison refuses stale evidence. Restore it. Verify no mission was assigned and only the authorized attempts affected history. Preserve discrepancies and return to read-only mode.
