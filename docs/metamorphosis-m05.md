# M05 · Educational continuity across model replacements

Baseline: M04 merged at `900ca1e45ff62d17262f9bf85d1121eb8b3bac5c`.
This is a desk-level **review** of two different model pins against one retained M01 chain. It never replaces a running model, approves staffing, appends to the transcript, or copies qualifications.

## Review a replacement

1. In Working Office → Task inbox → Academy, retain the prior model's evidence in **Permanent Student**. In **ΦGenome**, create the prior formation with **Reference current private transcript head** enabled. Keep the file and its separately noted packet digest before the change.
2. Prepare a separate formation for the replacement model on that same desk and profile. The two advertised model digests must differ; a tag change alone does not count. If the replacement formation includes a transcript head, it must be on or after the prior head in the same validated archive. Model selection in M04 is descriptive only, and this review does not perform a model switch.
3. In **Model replacement · educational continuity**, load both formation files with their respective saved digests, then open the review. It works against this desk's existing transcript without reading Ollama or issuing native requests. A missing, altered, unrelated or older chain, or a change of desk profile, cannot pass. Download the review separately and save the exact M01 transcript backup used to produce it.
4. To replay offline, use the reviewed checkout:

   ```sh
   node scripts/academy-continuity.mjs prior.phigenome PRIOR_DIGEST replacement.phigenome REPLACEMENT_DIGEST desk-backup.json REVIEW_DIGEST > replay.phicontinuity
   ```

   The final digest argument is optional for derivation; include the original packet digest for independent verification. On success the output is canonical JSON with no added newline and matches the downloaded record byte for byte. Use a fresh output filename; shell redirection can truncate a file before verification runs.

## What the record says

- The prior pinned transcript head occurs in the separately validated archive; the record binds the full backup's file SHA-256 and current head. It records the preserved prefix and later entries. A later snapshot can produce a new receipt; it does not replace an earlier receipt or rewrite the ledger.
- The historical and replacement columns count only each formation's exact model name, advertised digest, desk profile, and curriculum. Same-digest other tags and different curricula do not count. A replacement with prior evidence can show that evidence as its **own**, even if it predates the snapshot; none of the prior model's record is transferred.
- Exact baseline, exact guided, mismatch, incomplete and withdrawn outcomes are separate. Corrections and milestone withdrawals remain in the original chain; historical milestones are credited to their original exact evidence only. No milestone is a qualification.
- Later added records are not proof of a live switch date. An M04 genome configuration difference is reported, but M01 receipts do not establish that a particular genome was active. M03 references are not verified or counted. A replacement needing new evidence still requires its own separately authorized assessment.
- The export contains digests, model names, counts, and a profile fingerprint, not raw prompt/answer content, exam keys, or private notes. Handle it privately nonetheless. Unsigned digests do not prove authorship, provider honesty, or independently verified weight bytes.
- No new dependency, provider call, authorization, training, payroll, dispatch, or Pages UI. Synthetic browser IPC and exact replay are tested; native Windows file picking and an operator-led model replacement have not been field-tested. M06 remains separate.
