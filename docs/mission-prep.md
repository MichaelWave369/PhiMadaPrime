# The Autonomous Office · Mission prep and peer handoffs · 0.14.0

**Project 001 remains unstarted.** The bundled Operation Hot Path briefs are planning templates. The research claims, hardware availability and proposed specialties require verification. No local worker has been assigned on the operator's behalf.

![Mission prep in Chromium with synthetic inbox data](mission-prep.jpg)

## Preview without starting work

In the desktop app enable Working Office and open **Task inbox → Mission prep**. Explore four shifts of three desks. The actual saved worker name and role appear beside the proposed specialty. No worker profile changes. **Check local capacity** reads Dream Desk history and refreshes the inbox. It does not contact Ollama, measure free RAM or reserve slots. Return to tasks or close the inbox without saving to leave assignments untouched.

An empty project needs 12 task slots, 24 events for assignment and linking, and 12 Dream Desk requests. Estimates cover the initial proposals only. Allow extra capacity for subsequent work. History limits are shared across projects. Never delete records to clear a warning. Review historical attempts, held or archived work, and duplicate or older companion headers separately. An unrecognized edit to the project header may look like a new brief. Check existing tasks before saving.

**Save reviewed brief** deliberately queues one assignment through the existing append-only inbox with a current history head. Repeat the capacity check after each change. Saving does not grant execution. When the sponsor is ready, use [Approved Shift](approved-shift.md) as a separate decision. Keep this project out of qualification trials.

## Pass an excerpt to another desk

From an open task with a linked normal reply, use **Activity → Prepare peer handoff**. Native Dream Desk recovery checks the stored records. The UI compares the task, role, prompt, job, receipt, completion and authority flags. Highlight an exact passage and choose **Use selected text**. Select another desk, write a question and preview the entire new brief.

Only the excerpt, question and source references are passed along. Check the preview for sensitive content. Source material is quoted as untrusted text. The quoted text may still influence an answer. The recipient cannot use this path to execute instructions. Saving creates an ordinary task, retaining source and destination desk numbers, source task and job IDs, and the finish SHA-256 in its text. The recipient has no automatic access to the original. This is a human-reviewed quotation, not a signed chain of delegation. No automatic send, background processing, project access, GitHub write, or model call occurs. The 4,096-byte limit includes all references and quoting.

## Independent WaveLab procedure

Use the separate 0.14.0 worksheet and [nine gates](working-office.md#independent-wavelab-acceptance). Keep findings in the relevant governance, persistence, collaboration, recovery and offline rows. Record UTC, candidate and installed fingerprints, expected observations, actual observations and evidence digests.

1. In an isolated standard account, verify read-only startup. Check inbox counts, saved profiles and Dream Desk request count. Preview all twelve briefs offline, check capacity twice and close without saving. Compare counts and profiles after reopening. Confirm no model activity.
2. For later handoff testing use an existing disposable synthetic linked reply with two distinct sentences. If unavailable, mark this check BLOCKED. Do not run the real project. Select one sentence, verify same-desk selection is unavailable, and confirm a missing question or oversized excerpt prevents preview.
3. Preview, then exit without saving and verify no task was added. Repeat and deliberately save the synthetic handoff. Confirm the original task is intact, only the selected sentence was transferred, the receipt matches Activity and exactly one task appears. Reopen twice and check for unexpected work.
4. With a second window where available, change the inbox before saving. Expect stale-head refusal. Review any mismatch before retrying. No gate passes from a screenshot or automated run.

Run npm test, npm run build and node scripts/mission-smoke.mjs with Playwright Chromium. The browser test uses in-memory fake records and rejects unexpected native commands. No WaveLab results are inferred from it.
