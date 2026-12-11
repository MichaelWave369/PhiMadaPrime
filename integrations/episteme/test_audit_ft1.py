import copy
from hashlib import sha256
from itertools import product
import json
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest

from audit_ft1 import audit, AXES, FORMULA

NUMERALS = ('"CΩ":"0.50"', '"Λ":"0.10"', '"q":"0.10"', '"Φ":"0.00"', '"DΦ":"0.30"')


def fixture():
    a = {k: [f"Synthetic {k} {i}" for i in range(1, 13)] for k in AXES}
    rows = [dict(id=f"D{d:02}_P{p:02}_R{r:02}", domain=a["domain"][d-1], phase=a["phase"][p-1],
                 regulator=a["regulator"][r-1], letter="X", decision="TURN",
                 **{"CΩ": "0.50", "Λ": "0.10", "q": "0.10", "Φ": "0.00", "DΦ": "0.30"})
            for d, p, r in product(range(1, 13), repeat=3)]
    return a, rows


def html(rows):
    s = json.dumps(rows, ensure_ascii=False, separators=(",", ":"))
    for part in NUMERALS:
        k, v = part.split(":")
        s = s.replace(part, k + ":" + v[1:-1])
    # Any actual JS execution would throw; the offline auditor only parses the literal.
    return ("<script>\nconst NODES = " + s + ";\nthrow Error('never run');\n</script>").encode()


def rules(axes, sha):
    return {"schema": "episteme.ft1.policy.v1", "source_sha256": sha, "formula": FORMULA,
            "axis_labels": axes, "coefficient": dict(alpha="1", beta="1", gamma="0.5", delta="0"),
            "score_rounding": "half_up", "score_places": "2", "decision_basis": "rounded_score",
            "threshold": {"turn_at": "0.30", "stay_at": "0.50"}}


def run(raw, p=None):
    sha = sha256(raw).hexdigest()
    rule = json.dumps(p, ensure_ascii=False).encode() if p is not None else None
    return audit(raw, sha, rule, sha256(rule).hexdigest() if rule else None)


class FT1(unittest.TestCase):
    def setUp(self):
        self.axes, self.rows = fixture()
        self.raw = html(self.rows)
        self.p = rules(self.axes, sha256(self.raw).hexdigest())

    def test_missing_rule_is_not_a_pass(self):
        r = run(self.raw)
        self.assertEqual(r["core_rows"], 1728)
        self.assertEqual(r["decision_law"]["status"], "BLOCKED_MISSING_RULE")
        self.assertEqual(r["authority"], "none")
        self.assertEqual(r["layered_rows"], "NOT_EXAMINED")

    def test_all_exact_decimals_and_inclusive_boundary(self):
        r = run(self.raw, self.p)
        self.assertEqual(r["decision_law"], dict(status="MATCHES_SUPPLIED_RULE", compared=1728, discrepancies=[]))

    def test_raw_threshold_basis_distinct(self):
        self.p["decision_basis"] = "raw_score"
        r = run(self.raw, self.p)["decision_law"]
        self.assertEqual(len(r["discrepancies"]), 1728)
        self.assertEqual(r["discrepancies"][0]["recomputed_decision"], "ESCALATE")

    def test_threshold_change_preserves_mismatches(self):
        self.p["threshold"]["stay_at"] = "0.30"
        with self.assertRaises(ValueError):
            run(self.raw, self.p)
        self.p["threshold"]["stay_at"] = "0.31"
        self.p["threshold"]["turn_at"] = "0.30001"
        r = run(self.raw, self.p)["decision_law"]
        self.assertEqual(r["status"], "DIFFERENCES")
        self.assertEqual(len(r["discrepancies"]), 1728)

    def test_exact_score_mismatch_preserved(self):
        self.p.update(score_rounding="exact", score_places="0")
        r = run(self.raw, self.p)["decision_law"]["discrepancies"][0]
        self.assertEqual(r["recorded_score"], "0.30")
        self.assertEqual(r["recomputed_score"], "0.29500")

    def test_coherent_label_permutation_refused_against_rule(self):
        axes = copy.deepcopy(self.axes)
        axes["phase"][:2] = reversed(axes["phase"][:2])
        self.p["axis_labels"] = axes
        self.assertEqual(run(self.raw, self.p)["decision_law"]["status"], "AXIS_MISMATCH")

    def test_inconsistent_axis_row_rejected(self):
        self.rows[0]["phase"] = "Different"
        with self.assertRaises(ValueError):
            run(html(self.rows))

    def test_missing_and_duplicate_ids_rejected(self):
        self.rows[0]["id"] = self.rows[1]["id"]
        for rows in (self.rows, self.rows[1:]):
            with self.subTest(size=len(rows)), self.assertRaises(ValueError):
                run(html(rows))

    def test_json_duplicate_key_and_executable_initializer_rejected(self):
        for raw in (self.raw.replace(b'"id":', b'"id":"shadow","id":', 1),
                    self.raw.replace(b'];\n', b'].filter(fn);\n', 1),
                    self.raw.replace(b'0.50', b'5e-1', 1),
                    self.raw + self.raw):
            with self.subTest(), self.assertRaises(ValueError):
                run(raw)

    def test_data_in_non_script_ignored(self):
        with self.assertRaises(ValueError):
            run(self.raw.replace(b"<script>", b"<pre>").replace(b"</script>", b"</pre>"))

    def test_wrong_policy_source_rejected(self):
        self.p["source_sha256"] = "0" * 64
        with self.assertRaises(ValueError):
            run(self.raw, self.p)

    def test_cli_pin_and_atomic_receipt(self):
        with tempfile.TemporaryDirectory() as tmp:
            path = Path(tmp) / "source.html"
            path.write_bytes(self.raw)
            cmd = [sys.executable, "-B", str(Path(__file__).with_name("audit_ft1.py")), str(path), "--source-sha256"]
            bad = subprocess.run(cmd + ["0" * 64], capture_output=True)
            self.assertEqual((bad.returncode, bad.stdout), (2, b""))
            a = subprocess.run(cmd + [self.p["source_sha256"]], capture_output=True)
            b = subprocess.run(cmd + [self.p["source_sha256"]], capture_output=True)
            self.assertEqual(a.returncode, 1)
            self.assertEqual(a.stdout, b.stdout)
            self.assertEqual(json.loads(a.stdout)["decision_law"]["compared"], 0)
            rule = Path(tmp) / "rule.json"
            rule.write_text(json.dumps(self.p), encoding="utf-8")
            bad_rule = subprocess.run(cmd + [self.p["source_sha256"], "--rule", str(rule),
                                             "--rule-sha256", "0" * 64], capture_output=True)
            self.assertEqual((bad_rule.returncode, bad_rule.stdout), (2, b""))


if __name__ == "__main__":
    unittest.main()
