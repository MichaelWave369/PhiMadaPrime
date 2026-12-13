# Autonomous Office · Peer review and correction · 0.15.0

Project 001 remains unstarted. The comparison below uses synthetic records.

![Three records in a synthetic review](peer-review.jpg)

## Returning a finding

1. Begin with a [peer handoff](mission-prep.md) to another desk. A review reply must be saved and linked before comparison. Approved Shift uses a fresh session. For a different model fingerprint choose another local model in a separate shift.
2. Open the reviewer’s task in **Task inbox → Activity → Inspect peer review**. Confirm the original passage, question, model fingerprints and reference hashes. Two desks can use the same model. A different fingerprint by itself does not prove independent reasoning.
3. Highlight only the critique that should return. Select **Use highlighted critique**, write a specific correction request, then **Preview correction**. Check the original desk's current worker and role. The address is the desk, even if the profile changed. Leave without saving to discard the draft.
4. **Save reviewed brief** queues one ordinary task using the existing history head. The brief is limited to 4,096 UTF-8 bytes, including both job references and the quoted text. It cannot fit every pair of excerpts. Shorten the critique or begin with a smaller source selection if necessary. A submitted correction needs separate execution approval.
5. After a revision has its own linked reply, choose **Compare revision** on that task. Compare the selected original passage, selected critique and full revised answer. Expand each evidence section to see its job ID, model hash and receipt hash. No decision, approval or deployment is produced. Record any formal human decision through the existing Round Table review.

## Boundaries

The comparison reloads the inbox and uses existing native Dream Desk recovery. It checks linked tasks, successful completion, model identity and exact reconstruction of the two briefs. The review and revision must have empty prior-turn lists, no custom instructions and conversation mode off. Held or archived links cannot be compared. Original records are unchanged. Editing a quoted passage, copying to the wrong desk or losing a source prevents comparison. Preserve older records even when missing metadata prevents replay.

References are stored in the task text. An exact manually reconstructed brief can match. This checks consistency with saved records and does not authenticate authors, establish truth or prove the use of this UI. Treat model text as untrusted. Review privacy before including any excerpt. Existing inbox, shift and cancellation limits apply.

## WaveLab acceptance

Use a disposable account, synthetic records and the [nine gates](working-office.md#independent-wavelab-acceptance). Keep Project 001 out of all trials. Mark checks BLOCKED where suitable records are unavailable. Record UTC, hashes and actual observations.

- Open a review offline. Confirm no model request on inspection. Verify the same-model label with matching digests and compare another pair with different digests if available.
- Put a distinct private test marker outside each selected excerpt. Preview the returned task. Check the destination, exact references, absence of both markers and refusal of blank or oversized requests. Cancel without a save and verify unchanged counts.
- Explicitly save a synthetic request. Confirm exactly one new task and no execution. An inbox change in another window before saving must prevent the stale write. Check that a held original blocks reconstruction.
- With a previously completed synthetic revision, compare after two restarts. Check the three receipts against saved history. Confirm read-only startup and no automatic retry, acceptance or file write to a project.

Local checks use npm test, npm run build and node scripts/peer-review-smoke.mjs with Playwright Chromium. These fixtures exercise comparison and storage behavior without a live model.
