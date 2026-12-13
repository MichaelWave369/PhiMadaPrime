# The Autonomous Office · Approved Shift · 0.13.0

In the installed desktop, enable **Working Office**. Save a short brief from each of up to three desks. Open **Task inbox → Approved shift**, select tasks in run order, check local models and choose one. Review the exact text, saved roles and model fingerprint before **Approve and run**. Leave the inbox open. Use **Back to tasks → Activity** to read each linked proposal.

![Three synthetic briefs in Chromium with a simulated native service](shift.jpg)

## What approval covers

One foreground shift runs up to three independent local Dream Desk calls in order. A desk need not have its own resident model. All calls use the model chosen here, the saved task role, automatic device placement, an 8,192-token context request, temperature 0.3, up to 2,048 output tokens per call and the existing 300-second generation deadline per call. Each gets a fresh session, with no prior turns or shared model output. Only queued tasks with no linked work and briefs up to 4,096 UTF-8 bytes qualify. Previous attempts, including interruptions, are checked against native Dream Desk history before running.

The limit of three is enforced by the reviewed UI plan. The native command handles a single task at a time and rechecks the inbox head, task eligibility and absence of prior history under shared admission. It reads the brief and role from the inbox. This uses the existing trusted desktop boundary. It does not introduce a separate signed grant or OS approval dialog.

Successful replies are private unverified proposals. Linking verifies the exact job, session, role, brief and normal stop. Nothing checks answer quality or marks a task complete. No project selection, source changes, deployment, GitHub access, automatic retry, startup work or background scheduler is included.

**Stop shift** requests cancellation and blocks further briefs. Leaving the shift also requests a stop. An in-flight provider may continue computing, and a submitted inbox link can finish. After any error or interruption, inspect Activity and Dream Desk history before assigning new work. A reply can remain in history if linking failed. Existing history and inbox capacity limits still apply.

## Independent WaveLab checks

Use a new 0.13.0 worksheet with the [nine acceptance gates](working-office.md#independent-wavelab-acceptance). Keep 0.12.0 evidence separate. Use a disposable Windows account with synthetic briefs and local-only Ollama. Record UTC, exact hashes, operator, observed outcomes and limitations.

1. Start read-only. Verify the inbox is absent. Enable Working Office and save three fresh tasks. Hold a fourth. Verify held and archived tasks stay out. Opening and reviewing must produce no generation. Check that more than three selections are refused.
2. Select desks out of order. Approve once. Confirm one call at a time in that order, three distinct job IDs, exact model digest and three normal stops. Compare each linked receipt and original brief in Dream Desk. Check that output from one task never becomes input for another.
3. Use a new set and stop during the second generation. The first link should remain. The third must never start. Reopen twice, verify read-only startup and that no shift resumes. Record any unconfirmed provider stop.
4. Change an assignment in another window before approval where available. Expect stale-plan refusal. Try a busy slot, missing model and a response that reaches its token limit. No later brief may run after failure. Record unavailable cases as BLOCKED.
5. Check a previously attempted, unlinked task. Expect refusal before another generation. Verify project files and ledger permissions remained unchanged. Repeat offline with loopback available and check for remote fallback.

Run npm test, npm run build, node scripts/approved-shift-smoke.mjs and cargo test --locked --manifest-path src-tauri/Cargo.toml --no-default-features --lib. Chromium uses a fixture. Neither the fixture nor CI qualifies a WaveLab installation.
