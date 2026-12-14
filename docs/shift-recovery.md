# Autonomous Office · Rung 05 · Shift recovery

In Working Office → Task inbox → Approved shift, **Pause after brief** completes the active proposal and its link. **Stop shift** requests cancellation instead. A submitted link may finish. Neither action terminates Ollama itself. Closing the panel requests cancellation. Restart never authorizes inference.

![Synthetic paused shift in a browser fixture](recovery.jpg)

The existing native inbox and Dream Desk retain the authoritative records. One WebView local storage checkpoint (phimada.shift.checkpoint.v1) holds task IDs in order, the model digest, inbox head, attempt states and linked receipt digests. It is private, unsigned, profile-specific and best effort. Storage loss can lose the report. Use one window. Readback checks catch storage failures but cannot guarantee crash durability or cross-window locking.

Before calling the provider each item becomes pending. Only a confirmed link advances the saved head. Recheck compares the inbox and session history. Unexpected attempts or missing evidence hold the queue. A changed inbox prevents continuation of waiting items. Inspect ambiguous attempts manually. **Clear checkpoint only** discards the local summary, including unresolved flags. Preserve evidence first. It leaves native records intact.

Recovery permits fresh approval of the untouched suffix with the same model fingerprint. Zero automatic retries. For corrections use a separately reviewed new assignment. Scheduling remains serial with the [Approved Shift limits](approved-shift.md), inbox and session capacity checks. No live RAM, VRAM or thermal scheduling. No background daemon or automatic resume.

## Independent WaveLab checks

Keep the [nine gates](working-office.md) open. Use a backed-up disposable Windows profile and synthetic briefs only. Do not start Project 001. Any real inference requires separate local authorization.

1. Record hashes and verify read-only startup. Save three synthetic tasks. Review a shift and confirm no generation before approval.
2. With permission for a test run, pause during the first generation. Verify one linked receipt, two waiting rows and no second request. Capture the report privately.
3. Restart. Verify read-only startup, re-enable Working Office and recheck the saved shift. Compare IDs and digests against the inbox. Confirm no automatic call. Verify a different model digest cannot resume. Review and approve the remaining two only. Recheck all three receipts.
4. On another disposable run stop during generation. Preserve any partial record. Verify no later request and no automatic replay. Check ambiguous attempts against Dream Desk. Repeat with an unrelated inbox change while paused and verify the waiting suffix cannot resume.
5. Clear the checkpoint after recording observations. Confirm inbox history and Dream Desk remain intact. Record failures and use the documented rollback path if needed.

Browser simulation uses node scripts/approved-shift-smoke.mjs after npm run build. It exercises reload with a mock transport. It does not qualify native cancellation or Windows storage.
