# ΦConstruct R2 — catalog-pinned synthetic review

## Scope and authority freeze

Controlling scope: R1's [handoff contract](construct-handoff-r1.md), items 2–3 of its later gates, and the owner's instruction to continue integration. R1 is preserved unchanged, at the merged base `c0f2e034f058f97343ecbb5bc51ff8ee946f6ca4`. No private C10 material is imported. This candidate implements **content-pinned discovery and optional receipt projection**, not full owner authentication or the live ΦTrust Universal service. Actual authority is deferred; no executable permission is introduced.

- Catalog source: [PhiKeyhole369 candidate commit](https://github.com/MichaelWave369/PhiKeyhole369/tree/8b213939e4219a828a5ea4f6b5abfb3bedac5a9d) `catalog/construct-r2.json`; exact UTF-8 SHA-256 `71d8bea91e82b21473b6216dbaff3cf286fdec6547adb32bf31271692c7c6c89`.
- The checked-in copy is a fixed offline fixture. The consumer refuses all other byte sequences, including whitespace edits; no remote fetch, catalog rotation, owner authentication, signature, freshness claim, or auto-pinning. Catalog recognition is not trust in the producer or permission.
- Review reuses R1 validation; accepted means schema-reviewed **synthetic** proposal, never a permitted action. Without explicit `exportReceipt: true`, no receipt is generated. The optional in-memory receipt omits input ID, frequency values, duration, raw text and timestamps. It is identical for equivalent accepted proposals and cannot establish a unique event, authenticity or replay protection. No automatic export or storage.
- The matching TMC R2 candidate previews this receipt with explicit caller opt-in, not authenticated consent. Existing TMC signed courier and policy interfaces are not bypassed.

## Requirement-to-build and checks

| ID | Requirement | Implementation and verification |
|---|---|---|
| R2-01 | Recognize exact catalog only | `src/construct-registered-handoff.mjs`, altered-byte negative test |
| R2-02 | Preserve R1 deny-by-default boundary | R1 call; wrong producer, capability, evidence and authority negatives |
| R2-03 | Opt-in, minimized receipt | Projection test; IDs and parameters absent, non-boolean opt-in refused |
| R2-04 | No grant or persistence | Catalog and TMC negative-control tests; cross-repo Node → Python preview |

Targeted local implementation evidence: 5 Node tests (Keyhole + Office), 4 Python tests (TMC), and one actual cross-repository synthetic preview passed. Commands: `node --test tests/construct-registered-handoff.test.mjs` (Office); Keyhole `node --test tests/construct-catalog.test.mjs`; TMC `python -m unittest discover -s tests -p test_construct_receipt.py -v`. Full repository CI and independent proving-ground/release review are separate.

No dependency changes. No UI, runtime, audio playback, API, or database mutation. Rollback: revert this additive candidate commit; R1 remains intact. Next gate: owner-controlled trust registry/identity binding and explicit authenticated operator approval; no production use until independently reviewed.
