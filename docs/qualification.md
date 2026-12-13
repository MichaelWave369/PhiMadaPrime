# Rung 10 · Independent qualification of 0.12.0

**Field decision held.** The nine gates, workflows A–F and checks R1–R4 start NOT TESTED. The review kit changes no application files. Use the original unsigned PR #107 artifact from Windows run 49158248387. A rebuild of this review branch is a different candidate.

- PR head 8c64ec3a0364cd52d83ac524cc23ec327ba6bc0c
- Windows checkout 48894d3dd5404decc3bc4826f2ffacbbc3981e9a
- Merged commit db3f377dfde830977494eefa159c6b0a6380eec3
- Common tree cbd7a76d786bb5761e6c865ceafc1a028e00b126
- ZIP SHA-256 443341af41fe7802d73415743c83e956db936618f0970e5e98496e005ae0148c

## First run

1. Read the protection and backup steps in docs/WaveLab-acceptance.md. Use an isolated standard account on WaveLab with WebView2, two compatible local Ollama model digests and a disposable project. Never modify a production profile. Stop on a missing prerequisite or unexpected warning.
2. Open integrations/qualification/WaveLab-0.12.0.html locally in Edge or Chrome. Check the external ZIP digest against the delivery record before extracting. Compare the witness and setup before installation. The loose EXE differs from the NSIS application. Use the shortcut target after an authorized interactive install and close the application before checking installed files.
3. Use docs/working-office.md for the 0.12.0 paths and expanded procedures. For optional PowerShell checks work from integrations/sovereign-office and supply the exact PR head above. Never use the old 0.2.0 defaults or bypass policy. Worksheet documentation links open GitHub on request. During offline checks use the matching local files in the kit.
4. Run A–F, 01–09 and R1–R4. Keep a private dated log with operator alias, synthetic inputs, Windows build, observed model digests, admission results, UTC times, expected and actual observations, defects, and hashes of supporting artifacts. For R2 compare the same synthetic source and engineering heads before and after playback. For R3 observe a supported overlap, never use memory pressure to force a result.
5. Close the log, hash it with Get-FileHash -Algorithm SHA256 and reference the exact section in each applicable observation. Keep the log separate from the exported report. Save a new report before closing or resetting. No drafts are stored. Preserve failures, interruptions and retries separately. Gate 09 remains open until the second operator has actually repeated the work.

## Independent review

Have another operator repeat A–F with the same verified payload and fresh synthetic inputs, separate logs and a distinct trial ID. After joint review of both runs, record the final gate 09 observation in each worksheet before final export. If a worksheet was closed, use the same-trial resume procedure below. Never overwrite earlier records.

Use section 06 to select the two original Rung 10 JSON exports and all referenced evidence files. Older worksheet exports lack the new checks. Different outcomes, non-passing rows, missing files, package hashes used as observations, or evidence shared between runs stay unresolved. The comparison export contains the two report hashes and row outcomes without private notes or aliases.

This checks consistency only. It cannot authenticate operators, prove machine identity, validate the meaning of an observation or authorize acceptance. A human must verify original evidence, review every unresolved row and record a separate decision.

## Resume after closing or restarting

Save the private JSON before closing. On a fresh page, choose the last original Rung 10 export under **Resume a private report** and select **Resume same trial** before choosing package files. Check the displayed SHA-256 against a separately recorded hash. If it differs, discard the page and investigate. No unsaved entries can be recovered.

The operator and trial are locked to the imported values. Notes and evidence hashes return. FAIL and BLOCKED remain visible. Prior PASS rows return to NOT TESTED. Compare all five files again and review the original evidence before recording another PASS. If you run a new experiment, use a fresh page with a new trial reference.

Keep every export. Each resumed report records the SHA-256 chain of previous files, up to 128 restarts. The comparison rejects a report paired with an ancestor or another report sharing a recorded ancestor. These are unsigned records. Deleting history or fabricating records cannot be ruled out by this check. Verify the chain and operators independently. Use the updated worksheet for both operators and the comparison.

## Reproduce

Run npm test and node scripts/qualification-smoke.mjs with Playwright Chromium. Synthetic reports exercise refusal and comparison logic only. Run python3 scripts/qualification-kit.py NEWFILE.zip in a checkout containing the merged commit to assemble the offline reference set. The kit contains no installer or private observations.
