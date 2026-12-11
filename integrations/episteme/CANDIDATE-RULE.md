# ΦEpisteme Decision Rule v0.1

This is a new, frozen candidate requested by the architect, not Jeffrey's historical scoring rule. The FT-1 historical auditor remains unchanged. This candidate has no execution, promotion, or intervention authority; its labels are symbolic.

- Score: **CΩ − 0.50Λ − 0.50q − 0.25Λq + 0.50Φ**.
- All four inputs are exact base-10 decimals in [0,1]; malformed and out-of-range input is refused, never clamped.
- **ESCALATE** below 0.10; **TURN** on [0.10, 0.40); **STAY** on [0.40, ∞). Do not round before classification. Do not clamp the score.
- Inputs are treated as given, not inferred observations. No statistical or physical validity is implied.
- The product penalty strengthens the effect of either cost as the other rises. For fixed other inputs, the score increases with continuity and recovery and decreases with burden and contradiction. Its theoretical range is [−1.25, 1.50], obtained at the opposite corners of the input box.

The policy and 16 handwritten synthetic expected outcomes are separate hashed JSON files. The fourth input is recoverability Φ, not the recorded score. An independent implementation using integer scaling on the tenths grid checks 14,641 points and 53,240 directed adjacent comparisons. The tenths-grid test is finite; the monotonic property over the input box follows directly from the signs of the coefficients and the nonnegative interaction terms. Decimal neighbors of both cutoffs are also tested. Python uses exact rational arithmetic and requires no external dependencies.

```sh
python -B integrations/episteme/candidate_rule.py
python -B -m unittest discover -s integrations/episteme -p 'test_candidate_rule.py' -v
# Optional: private local comparison. Obtain the expected exact source pin independently.
python -B integrations/episteme/candidate_rule.py --atlas ATLAS.html --source-sha256 SOURCE_SHA256
```

In the optional comparison, rows are historical labels and columns are candidate labels. Counts of more/less severe labels use only the symbolic ordering ESCALATE > TURN > STAY. Neither label agreement nor equality to the displayed scores is an accuracy metric. Exit 0 means the requested calculation completed, not the discovery or authentication of the historical rule. Inputs are never rendered, uploaded, or rewritten. Only aggregate counts are printed. Keep private source and receipts out of public commits.

For v0.2, define a new policy and freeze expectations before evaluation; do not overwrite these fixtures or adjust v0.1 to improve agreement after seeing the comparison.
