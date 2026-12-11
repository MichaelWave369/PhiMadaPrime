# ΦEpisteme R0.4 · FT-1 Atlas intake

**Controlling intent:** Operation First Theorem FT-1. Freeze bytes, extract data without executing the HTML, and compare against a separately specified decision law. This candidate implements local data intake and a prospective comparator; it does not qualify the historical decision law.

| Requirement | Implementation / evidence |
| --- | --- |
| Pin exact source bytes | SHA-256 over original bytes before parsing; 2 MB cap. |
| Do not execute source | The Python standard library parses HTML as text. Only a strict literal JSON `const NODES = …;` is read. This is a format-specific reader, not a JS interpreter or sanitizer. |
| Cover all core labels | Exact 12×12×12 grid, unique row IDs, axis labels consistent and one-to-one. Row order may vary; a coherent name permutation is only detectable against a separately supplied axis map or an unchanged external source pin. |
| Retain discrepancies | Complete row-level score and decision differences, in ID order, against the supplied policy; no approximation tolerance. |
| Fail closed | Missing policy, wrong pins, malformed data, labels that disagree with the rule, and numerical discrepancies cannot return success. |
| Preserve governance | No IPC, browser file import, auto-dispatch, authentication, canonicalization, or write privileges. Existing FT-0 proofs are unchanged. |

## Reproduce

```sh
python -B -m unittest discover -s integrations/episteme -p 'test_audit_ft1.py' -v
python -B integrations/episteme/audit_ft1.py ATLAS.html --source-sha256 SOURCE_SHA256
python -B integrations/episteme/audit_ft1.py ATLAS.html --source-sha256 SOURCE_SHA256 \
  --rule RULE.json --rule-sha256 RULE_SHA256
```

Obtain the expected pins independently. Do not copy original data or local difference receipts into this repository. Receipt is JSON on stdout. Exit 0 means `MATCHES_SUPPLIED_RULE` only, not authenticity, scientific validity, or deployment authority. Exit 1 means meaningful but blocked or discrepant evidence; exit 2 means refused input. No exports or file writes occur unless the caller explicitly redirects stdout. Policy keys:

- `schema`: `episteme.ft1.policy.v1`; `source_sha256`: same Atlas pin.
- `formula`: `CΩ−αΛ−βq−γΛq+δΦ`. `coefficient`: exact decimal **strings** for `alpha`, `beta`, `gamma`, `delta`.
- `axis_labels`: `domain`, `phase`, `regulator`, each an ordered list of 12 distinct labels.
- `threshold`: decimal strings `turn_at < stay_at`, both inclusive lower bounds for their respective classes; below `turn_at` is ESCALATE.
- `score_rounding`: `exact`, `half_even` or `half_up`. `score_places`: string integer from 0 to 12; `"0"` required as sentinel in exact mode. `decision_basis`: `raw_score` or `rounded_score`.

That policy shape is a supported hypothesis, not an interpretation of any historical source. If the real rule uses other operators, endpoint conventions, latent precision, or rounding order, it is unsupported until reviewed and implemented. Visible fields are exact as printed; tests do not reconstruct unprinted precision or fit parameters. The auditor examines core records only. Layered records and interpretation remain outside this slice.

## Independent review handoff

Run the synthetic tests, then replay against separately authorized, pinned local data and rule. Verify source and rule pins again, compare full receipts, and independently check boundary tie cases and whole-axis label permutations. Do not approve historical fidelity without the author’s documented rule or transfer private data to a public service.
