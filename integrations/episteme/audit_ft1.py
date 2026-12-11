"""FT-1 offline data reader. Never renders HTML or executes its scripts."""

import argparse
from collections import Counter
from decimal import Decimal, ROUND_HALF_EVEN, ROUND_HALF_UP, localcontext
from hashlib import sha256
from html.parser import HTMLParser
from itertools import product
import json
import re
import sys

AXES = ("domain", "phase", "regulator")
NUMBERS = ("CΩ", "Λ", "q", "Φ", "DΦ")
DECISIONS = ("ESCALATE", "TURN", "STAY")
IDS = frozenset(f"D{d:02}_P{p:02}_R{r:02}" for d, p, r in product(range(1, 13), repeat=3))
ROW_KEYS = {"id", "letter", "decision", *AXES, *NUMBERS}
FORMULA = "CΩ−αΛ−βq−γΛq+δΦ"
CASE_LIMIT = 2_000_000
POLICY_LIMIT = 16_384


def require(condition, reason):
    if not condition:
        raise ValueError(reason)


def read_pinned(path, digest, cap):
    require(re.fullmatch(r"[a-f0-9]{64}", digest), "invalid SHA-256 pin")
    with open(path, "rb") as file:
        raw = file.read(cap + 1)
    require(len(raw) <= cap, "input byte limit exceeded")
    require(sha256(raw).hexdigest() == digest, "input SHA-256 mismatch")
    return raw


def obj(pairs):
    result = {}
    for k, v in pairs:
        require(k not in result, "duplicate JSON key")
        result[k] = v
    return result


def number(text):
    require(type(text) is str and re.fullmatch(r"-?(?:0|[1-9][0-9]{0,3})(?:\.[0-9]{1,12})?", text),
            "unsupported decimal")
    return Decimal(text)


DECODER = json.JSONDecoder(object_pairs_hook=obj, parse_float=number, parse_int=number, parse_constant=number)


class ScriptData(HTMLParser):
    """Only consider the unique literal NODES declaration in an inline script."""
    def __init__(self):
        super().__init__(convert_charrefs=False)
        self.script = False
        self.tables = []

    def handle_starttag(self, tag, attrs):
        self.script = tag == "script" and all(k != "src" for k, _ in attrs)

    def handle_endtag(self, tag):
        if tag == "script":
            self.script = False

    def handle_data(self, data):
        if self.script:
            for match in re.finditer(r"(?m)^\s*const[ \t]+NODES[ \t]*=[ \t]*", data):
                self.tables.append(data[match.end():])


def label(s):
    return type(s) is str and 0 < len(s) <= 100 and all(c.isprintable() for c in s)


def extract(raw):
    parser = ScriptData()
    parser.feed(raw.decode("utf-8", errors="strict"))
    parser.close()
    require(len(parser.tables) == 1, "expected one literal inline NODES declaration")
    table = parser.tables[0]
    rows, end = DECODER.raw_decode(table)
    require(table[end:].lstrip().startswith(";"), "NODES initializer is not a standalone JSON literal")
    require(type(rows) is list and len(rows) == len(IDS), "wrong core row count")
    seen = set()
    axes = {axis: {} for axis in AXES}
    for r in rows:
        require(type(r) is dict and r.keys() == ROW_KEYS, "wrong row schema")
        key = r["id"]
        require(type(key) is str and key in IDS and key not in seen, "invalid or duplicate row ID")
        seen.add(key)
        require(type(r["decision"]) is str and r["decision"] in DECISIONS, "unknown decision")
        require(label(r["letter"]), "invalid row letter")
        require(all(type(r[k]) is Decimal for k in NUMBERS), "row numbers must be exact decimal literals")
        for axis, index in zip(AXES, (key[1:3], key[5:7], key[9:11])):
            require(label(r[axis]), "invalid axis label")
            require(axes[axis].setdefault(index, r[axis]) == r[axis], "inconsistent axis labels")
    require(seen == IDS, "missing core labels")
    require(all(len(set(x.values())) == 12 for x in axes.values()), "axis labels must be unique")
    return sorted(rows, key=lambda row: row["id"]), {
        axis: [names[k] for k in sorted(names)] for axis, names in axes.items()
    }


def load_policy(raw, source_pin):
    p = DECODER.decode(raw.decode("utf-8", errors="strict"))
    keys = {"schema", "source_sha256", "formula", "coefficient", "axis_labels",
            "score_rounding", "score_places", "decision_basis", "threshold"}
    require(type(p) is dict and p.keys() == keys and p["schema"] == "episteme.ft1.policy.v1",
            "unsupported policy schema")
    require(p["source_sha256"] == source_pin and p["formula"] == FORMULA, "policy source or formula mismatch")
    require(type(p["coefficient"]) is dict and p["coefficient"].keys() == {"alpha", "beta", "gamma", "delta"},
            "missing or unexpected coefficient")
    require(type(p["threshold"]) is dict and p["threshold"].keys() == {"turn_at", "stay_at"},
            "missing or unexpected threshold")
    p["coefficient"] = {k: number(v) for k, v in p["coefficient"].items()}
    p["threshold"] = {k: number(v) for k, v in p["threshold"].items()}
    require(p["threshold"]["turn_at"] < p["threshold"]["stay_at"], "unordered thresholds")
    require(p["score_rounding"] in ("exact", "half_even", "half_up"), "unsupported rounding")
    require(type(p["score_places"]) is str and p["score_places"] in tuple(map(str, range(13))),
            "unsupported score precision")
    require(p["score_rounding"] != "exact" or p["score_places"] == "0", "exact mode requires score_places=0")
    require(p["decision_basis"] in ("raw_score", "rounded_score"), "unsupported decision basis")
    require(type(p["axis_labels"]) is dict and p["axis_labels"].keys() == set(AXES), "axis labels absent")
    for words in p["axis_labels"].values():
        require(type(words) is list and len(words) == 12 and all(map(label, words))
                and len(set(words)) == 12, "invalid policy axis labels")
    return p


def evaluate(rows, axes, policy):
    if policy is None:
        return {"status": "BLOCKED_MISSING_RULE", "compared": 0, "discrepancies": []}
    if policy["axis_labels"] != axes:
        return {"status": "AXIS_MISMATCH", "compared": 0,
                "discrepancies": [{"fields": [a for a in AXES if axes[a] != policy["axis_labels"][a]]}]}
    alpha, beta, gamma, delta = (policy["coefficient"][k] for k in ("alpha", "beta", "gamma", "delta"))
    turn, stay = (policy["threshold"][k] for k in ("turn_at", "stay_at"))
    difference = []
    # Finite decimals with at most 12 fraction and 4 integer digits; all products and sums
    # fit exactly within 64 significant decimal digits. No float conversion.
    with localcontext() as ctx:
        ctx.prec = 64
        for r in rows:
            raw = r["CΩ"] - alpha * r["Λ"] - beta * r["q"] - gamma * r["Λ"] * r["q"] + delta * r["Φ"]
            rounding = policy["score_rounding"]
            score = raw if rounding == "exact" else raw.quantize(
                Decimal(1).scaleb(-int(policy["score_places"])),
                rounding=ROUND_HALF_EVEN if rounding == "half_even" else ROUND_HALF_UP,
            )
            tested = raw if policy["decision_basis"] == "raw_score" else score
            decision = "STAY" if tested >= stay else "TURN" if tested >= turn else "ESCALATE"
            if score != r["DΦ"] or decision != r["decision"]:
                difference.append({"id": r["id"], "raw_score": str(raw),
                                   "recorded_score": str(r["DΦ"]), "recomputed_score": str(score),
                                   "recorded_decision": r["decision"], "recomputed_decision": decision})
    return {"status": "DIFFERENCES" if difference else "MATCHES_SUPPLIED_RULE",
            "compared": len(rows), "discrepancies": difference}


def audit(raw, pin, rule_raw=None, rule_pin=None):
    require(len(raw) <= CASE_LIMIT and sha256(raw).hexdigest() == pin, "source pin mismatch")
    if rule_raw is not None:
        require(len(rule_raw) <= POLICY_LIMIT and sha256(rule_raw).hexdigest() == rule_pin, "rule pin mismatch")
    rows, axes = extract(raw)
    counts = Counter(r["decision"] for r in rows)
    policy = None if rule_raw is None else load_policy(rule_raw, pin)
    return {"schema": "episteme.ft1.audit.v1", "authority": "none", "historical_authentication": "NOT_ESTABLISHED",
            "source_sha256": pin, "rule_sha256": rule_pin, "core_rows": len(rows),
            "layered_rows": "NOT_EXAMINED", "decisions_recorded": {d: counts[d] for d in DECISIONS},
            "decision_law": evaluate(rows, axes, policy),
            "scope": "Displayed decimal inputs only; upstream precision and rounding are not inferred."}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("atlas", help="local HTML read as bytes, never opened as a page")
    parser.add_argument("--source-sha256", required=True)
    parser.add_argument("--rule")
    parser.add_argument("--rule-sha256")
    args = parser.parse_args()
    try:
        require(bool(args.rule) == bool(args.rule_sha256), "rule path and independent pin must be supplied together")
        raw = read_pinned(args.atlas, args.source_sha256, CASE_LIMIT)
        rule = read_pinned(args.rule, args.rule_sha256, POLICY_LIMIT) if args.rule else None
        out = audit(raw, args.source_sha256, rule, args.rule_sha256)
    except (ValueError, OSError, RecursionError, ArithmeticError) as ex:
        # Do not reflect arbitrary path, key name or HTML contents in a receipt.
        print(f"FT-1 refused input ({type(ex).__name__})", file=sys.stderr)
        return 2
    print(json.dumps(out, ensure_ascii=True, sort_keys=True, separators=(",", ":")))
    return 0 if out["decision_law"]["status"] == "MATCHES_SUPPLIED_RULE" else 1


if __name__ == "__main__":
    sys.exit(main())
