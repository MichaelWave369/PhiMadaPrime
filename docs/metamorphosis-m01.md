# Operation Metamorphosis · M01 · The Permanent Student

Controlling input: Directive 001. Baseline inspected: PhiMadaPrime
`3074250167223b52c1bdac3bb36a884f3505c9ff` (#132, Desk Academy). No overlapping
open PR was found at intake; the existing #42 is an older Φ World proposal.
M01 does not modify external repositories.

## Compatibility audit

| Existing feature | M01 relationship |
| --- | --- |
| Desk Academy | Uses the established v1 course catalog, lesson evaluator, nine practice sets, and profile-derived exercise stamp. Uses stable course IDs with the v1 ordered configuration. |
| Dream Desk | Reads the existing bounded history and verified native recovery. An opt-in flag returns the exact native JSON data used to hash the original receipt. Standard recovery and export stay unchanged. |
| First Breath and Aptitude | Reuses the same desk/profile identity function. Does not convert First Breath or Aptitude scores into Academy examinations. |
| Right Fit and staffing | Retains model name and exact digest on each exam; makes no roster update or claim about another model's ability. |
| ANC First Paycheck | Uses the same continuity principle as payroll (stable numeric desk slot). No wallet read, pay, spending or promotion. |
| Persisted worker profiles | Does not rewrite them. Snapshots capture name and role as observed; the ledger is attached to the desk number, not a name, model, or claimed cross-runtime identity. |

PhiPantheon was inaccessible at the supplied address (GitHub connector 404,
public clone required credentials). No contract was assumed or copied. Compare
its actual identity/continuity contract when available before specifying a
portable identity in M02. The linked READMEs also identify PhiAgentOS's governed
userspace identities, PhiBot's specialist runtime and exact-revision evidence,
PhiVital369's health/recovery ledgers, and PhiInfinitum's deterministic
formation reference. None provides a verified drop-in Academy transcript
contract, and M01 adds no dependency on any of them.

## Use in the installed desktop

1. Open **Working Office → Task inbox → Academy → Permanent Student** on a
   disposable profile. Select a desk. **Preview evidence capture** stages the
   current profile and stage/course snapshot and reads only matching Academy
   history. The first capture also imports previous/current legacy plans when
   available, without assigning them dates or touching the saved profile.
2. Review the preview and select **Retain reviewed evidence**. The button
   reads the native records again before writing. An active session, reused
   session or nonmatching configuration is excluded. A retained interruption
   is an observation, not a proof of completion. Non-exact and partial results
   are preserved without competence claims. An exact baseline applies only to
   that exercise and model; an exact guided result is instruction-assisted.
3. **Read transcript** shows profile snapshots, stage records, exact model
   fingerprints, recorded prompts, replies and receipts. For an exact baseline,
   select its entry, add a reason, confirm review, and approve an educational
   milestone. The review is unsigned and does not promote or qualify the model.
   Use **Append correction** to withdraw an interpretation or record a rollback
   without deleting the original. Correct both a milestone and its source
   independently if both need review; a corrected source must not be relied on.
4. **Download private transcript backup**. Retain the file privately; it
   includes prompts and responses. To recover, select and restore it to the same
   desk in a fresh profile or one with a strictly matching shorter history.
   Older, duplicate, mismatched and divergent histories are refused. If local
   storage is unreadable, preserve it and use a fresh disposable profile for
   recovery, never overwrite evidence to make the UI green.

Audit a backup offline: `node scripts/verify-academy-transcript.mjs 1 path/to/backup.json`.
The verifier rechecks the hash chain, native start and finish data hashes,
bindings, and exercise results without Dream Desk, Ollama or any credentials.
A self-consistently rewritten unsigned backup is not cryptographic proof of
authorship, model execution or a genuine operator approval. Compare an
independently conveyed archive digest or trusted head for custody.

## Limits and field acceptance

M01 is an opt-in archival path, not an automatic retention job. Retain reviewed
evidence while the source history is available; generation history still has its
64-request cap. The transcript can be read, backed up, scored against its fixed
v1 exercise oracle and recovered without Dream history. Unsupported curricula
are intentionally refused. Preserve the v1 oracle when adding a new version.
Only observed profile and plan changes are recorded. Local WebView storage is
atomic per replacement with Web Locks and stale-state checks, not a filesystem
durability or encryption guarantee. Each desk is capped at 192 events and
3 MiB, and shared browser quota may be lower. The previous value survives a
failed write. Save an external local backup; no automatic cleanup or eviction.

Check **Read transcript**, preview/discard with no history writes, then
retain existing known evidence on two desks; restart, export and restore into a
fresh disposable profile; verify the head with the offline CLI. On separately
approved live Ollama requests only, compare native start/finish fingerprints and
judge a baseline, guided and incomplete result separately. No live or Windows
acceptance is implied by Chromium mocks or CI. Pages must not bundle the
transcript implementation. Trust Gauntlet and R21 remain in force.

**Next rung, after M01 review:** M02 should package a versioned curriculum,
prerequisites, fixtures and a verifier contract without shipping private raw
transcripts by default or conferring model qualifications on import.
