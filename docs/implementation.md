# Autonomous Office · Rung 04 · Implementation follow-up

A human can turn a rechecked private worktree receipt into one local inbox assignment. The brief contains a task ID, desk, receipt and content hashes, check outcomes and instructions. Treat hashes as private metadata. No files, literal values, original task brief or model reply accompany it. A recipient may need to ask for evidence. The text reference is not a signed link or proof of independent review.

![Synthetic browser fixture showing peer verification](implementation.jpg)

## Independent WaveLab procedure

Use a disposable Windows profile and synthetic local Git repository. Keep Project 001 closed. Record version, hashes, screenshots and observations privately. Preserve the [nine acceptance gates](working-office.md).

1. Follow [First Worktree](first-worktree.md) with a synthetic README.md. Record checkout hashes. Change blue to gold in a proposal. Require gold and exclude blue. Confirm only the private copy checks.
2. Restart into read-only mode. Enable Working Office, open the original task in Task inbox and choose **Recheck saved worktrees**. Confirm **Request peer verification** excludes the original desk. Select a different desk and compare the complete preview to the receipt. Verify neither color, project name nor source appears. A different desk may share a model. Check fingerprints separately before treating a review as independent.
3. Close without saving and confirm no task was added. Repeat and choose **Save reviewed brief** once. Confirm exactly one queued assignment, unchanged original history and no automatic model call. Reopen the original task, recheck and select again. An identical brief should be disabled even after restart.
4. Make a separate proposal missing the required string. Recheck and confirm **Request a repair** allows the original desk and lists the failure. If both versions pass, expect no improvement claim. Confirm archived tasks and invalid receipts offer no follow-up.
5. Verify checkout hashes and Git status are unchanged. No project test, patch application, automatic retry or dispatch is part of this workflow. Record discrepancies and stop on unexpected writes. Preserve the test profile and use the Working Office rollback procedure.

For a synthetic browser regression run npm run build followed by node scripts/office-native-ui-smoke.mjs. The script mocks native IPC. Windows acceptance remains pending.
