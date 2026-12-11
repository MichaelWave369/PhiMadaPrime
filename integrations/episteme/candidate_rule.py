"""Prospective FT-1 decision rule; historical comparisons are descriptive only."""

import argparse
from dataclasses import dataclass
from fractions import Fraction
from pathlib import Path
import json
import re
import sys

from audit_ft1 import CASE_LIMIT, DECISIONS, extract, obj, read_pinned

HERE = Path(__file__).resolve().parent
RULE_SHA = "9b1dcb11ddee2b50798aa51a16d27ea404ca89d144e754409c464c940c52d84b"
FIXTURES_SHA = "d8491f9cf6e4cd009297ed1c2ff3f1fec08ec017d73ed92b0fba5099801c9a43"
FIELDS = ("CΩ", "Λ", "q", "Φ")


def decimal(text):
    if type(text) is not str or not re.fullmatch(r"-?(?:0|[1-9][0-9]{0,3})(?:\.[0-9]{1,12})?", text):
        raise ValueError("expected a bounded plain decimal string")
    return Fraction(text)


def read_frozen(name, pin, directory=HERE):
    return json.loads(read_pinned(directory / name, pin, 16_384), object_pairs_hook=obj)


@dataclass(frozen=True)
class Rule:
    alpha: Fraction
    beta: Fraction
    gamma: Fraction
    delta: Fraction
    turn_at: Fraction
    stay_at: Fraction

    def evaluate(self, raw):
        c, l, q, phi = map(decimal, raw)
        if not all(0 <= x <= 1 for x in (c, l, q, phi)):
            raise ValueError("inputs must be normalized to [0,1]")
        score = c - self.alpha*l - self.beta*q - self.gamma*l*q + self.delta*phi
        decision = "STAY" if score >= self.stay_at else "TURN" if score >= self.turn_at else "ESCALATE"
        return score, decision


def load_rule(directory=HERE):
    p = read_frozen("candidate-rule-v0.1.json", RULE_SHA, directory)
    a, t = p["coefficient"], p["threshold"]
    return Rule(*(decimal(a[k]) for k in ("alpha", "beta", "gamma", "delta")),
                decimal(t["turn_at"]), decimal(t["stay_at"]))


def replay_fixtures(rule):
    cases = read_frozen("candidate-fixtures-v0.1.json", FIXTURES_SHA)["cases"]
    for label, inputs, score, decision in cases:
        if rule.evaluate(inputs) != (decimal(score), decision):
            raise ValueError(f"frozen synthetic expectation failed: {label}")
    return len(cases)


def compare(rule, rows):
    # Labels form an ordering under the policy, not a claim about real-world risk.
    order = {d: i for i, d in enumerate(DECISIONS)}
    matrix = {a: {b: 0 for b in DECISIONS} for a in DECISIONS}
    exact = more_severe = less_severe = 0
    for row in rows:
        # 'f' preserves the source's displayed decimal value, without a float conversion.
        score, candidate = rule.evaluate([format(row[key], "f") for key in FIELDS])
        recorded = row["decision"]
        matrix[recorded][candidate] += 1
        exact += score == Fraction(row["DΦ"])
        more_severe += order[candidate] < order[recorded]
        less_severe += order[candidate] > order[recorded]
    return {"rows": len(rows), "recorded_to_candidate": matrix, "labels_agree": len(rows) - more_severe - less_severe,
            "candidate_more_severe_label": more_severe, "candidate_less_severe_label": less_severe,
            "scores_equal_as_printed": exact,
            "interpretation": "DESCRIPTIVE_ONLY_NOT_ACCURACY_OR_HISTORICAL_FIDELITY"}


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--atlas", help="optional private HTML source, read as text without execution")
    ap.add_argument("--source-sha256", help="independently obtained SHA-256 for that source")
    args = ap.parse_args(argv)
    if bool(args.atlas) != bool(args.source_sha256):
        ap.error("pass --atlas and --source-sha256 together")
    try:
        rule = load_rule()
        count = replay_fixtures(rule)
        report = {"schema": "episteme.candidate-rule.receipt.v1", "candidate": "PHIEPI-DECISION-0.1",
                  "rule_sha256": RULE_SHA, "fixtures_sha256": FIXTURES_SHA, "authority": "none",
                  "synthetic_cases_passed": count, "historical_rule_fidelity": "NOT_EVALUATED",
                  "source_sha256": args.source_sha256, "atlas_comparison": None}
        if args.atlas:
            raw = read_pinned(args.atlas, args.source_sha256, CASE_LIMIT)
            rows, _ = extract(raw)
            report["atlas_comparison"] = compare(rule, rows)
    except (ValueError, OSError, RecursionError, ArithmeticError) as ex:
        print(f"Candidate rule refused ({type(ex).__name__})", file=sys.stderr)
        return 2
    print(json.dumps(report, sort_keys=True, separators=(",", ":")))
    return 0


if __name__ == "__main__":
    sys.exit(main())
