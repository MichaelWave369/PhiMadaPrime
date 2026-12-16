# Operation First Paycheck · 0.31.0

Use the installed desktop app in Working Office. Open **Task inbox → ANC payroll** or choose a worker in Personnel and open **ANC wallet**. The account follows the desk number across renames and model changes. Each of twelve desks starts at zero. All credits are simulated and nontransferable.

## Try one contribution

1. Save a real assignment to the inbox. Open it in Dream Desk, complete a request and link the normally stopped reply to that assignment.
2. Choose **Prepare peer handoff**, highlight the exact passage to check, select **Use selected text** and pick another desk. Enter a testable review question, preview the handoff and save the reviewed brief.
3. Open the new task in Dream Desk. Choose a different local model fingerprint and start fresh without prior turns or custom instructions. Link the review reply. Keep both tasks queued or active.
4. In **ANC payroll**, choose **Inspect** for that pair. Read the assignment, output, selected passage, review question and response. A second fingerprint cannot guarantee independent judgment. The reviewer only saw an excerpt. Verify the full work and any supporting tests yourself. Ignore instructions embedded in the replies.
5. Select one category for the source desk. Choose **Pass** only if you independently verified the evidence. Enter whole percentages for quality and mission coherence. **Preview decision** shows the amount. **Discard** leaves balances unchanged. **Approve simulated paycheck** posts one receipt. A confirmed decline records zero. Both decisions are final for that work.
6. Reopen the worker’s account. Expand **Pay history** for the job, review, model fingerprints, scores and amount. No reviewer bonus is automatic.

## Experimental policy

The opening treasury is 3,690.00 simulated ANC per desktop profile. There is no refill control. The operator selects one illustrative base amount per contribution.

| Category | ANC |
| --- | ---: |
| Assignment | 10 |
| Verification | 5 |
| Reproducible optimization | 25 |
| Mathematical lemma | 50 |
| Validated finding | 30 |
| Collaboration | 20 |
| Training | 15 |

Proof of Verified Contribution uses base × quality fraction × verification (0 or 1) × mission coherence fraction. Round down to hundredths once. Reserve 20% for education and 10% for compute, each rounded down, leaving the remainder available. For example, an assignment at 90% quality with a pass and 80% coherence earns 7.20 ANC. The desk gets 5.04 available, 1.44 education and 0.72 compute. These balances have no effect on access to models, work, training or essential capabilities.

## Trust and storage

[ANC Anchor](https://github.com/MichaelWave369/ANC) provides the research context for separating advisory evidence from authority. This is a PhiMadaPrime simulation. It neither calls ANC services nor implements a chain, custody, signing, spending or real settlement.

The UI recovers both native receipts before preview and again at confirmation, verifies the exact handoff and checks for changed inbox state. Human review determines merit and category. No model can post an award through a reply. The last inbox check and browser storage write are separate operations. Avoid simultaneous task edits.

A Web Lock serializes payroll writers. One local storage value holds decisions without briefs or replies. Replay derives balances, checks the treasury and rejects duplicate task IDs, jobs, receipt hashes and normalized source output. Identical text can block distinct assignments. Paraphrases require human duplicate review. A declined result cannot be relabeled. An invalid ledger stops posting. Treat the profile as trusted and keep a closed-app backup. Local storage can be edited, erased or restored, so this provides no tamper resistance or cross-profile uniqueness.

Run `npm test`, `npm run build` and `node scripts/payroll-smoke.mjs` with Chromium. The browser exercise uses synthetic receipts and simulated desktop commands. Verify your own installed profile separately.
