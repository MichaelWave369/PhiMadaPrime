# Local workforce pilot: one approval, one isolated document

This candidate adds a guided entry point to the existing native R2.0 documentation workforce. It does not enable IronBridge dispatch or replace its field gates.

1. In the Windows desktop app, open Directory and inspect PhiMadaPrime. Open repository missions in Governed Workforce.
2. Enter a known exact source revision under **Local pilot · fixed review card**. The app does not query GitHub or verify that the target path is unused.
3. Select **Prepare fixed local pilot**. This records a proposal and scopes it through the existing native engine. No worker runs yet. Read the manifest and check the repository, source, one file, and exact output text.
4. Check the existing exact-manifest approval and select **Authorize exact local mission**. The existing native engine records lifecycle stages, writes only its private artifact, reads it back and returns a review-ready result or the actual failure. This is automated after one authorization; the template does not call an LLM, shell, project tests, a credential store, or GitHub.
5. Inspect the generated document, proposed diff and lifecycle evidence. Export is optional and separate. Reopen to check the same recorded outcome. Recovery is explicit; never rerun a consumed reservation. See [R2.0 custody and threat model](first-office-workforce.md).

The fixed pilot is not exposed in the public Pages build or the checkout-write view. It supplies no repository, publication, or merge authority. Its review-ready result is a static machine check, not independent human approval.

## Qualification

Run `npm test`, `npm run build` and `node scripts/workforce-desk-smoke.mjs`. That browser test routes to synthetic IPC, not the native worker. Run the existing native Rust workforce tests and then one separately approved Windows desktop walkthrough in an isolated candidate before claiming native acceptance. Use a fixed test source and verify the returned artifact and event order via the existing independent handoff verifier. No automatic retries or production app-data changes are part of this plan.

This is not yet a general-purpose worker. A follow-on must prove a separately confined fixture runner with real test execution, cancellation and restart/duplicate controls before any model-generated commands or real project writes are considered.
