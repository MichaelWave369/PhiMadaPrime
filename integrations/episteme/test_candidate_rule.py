import contextlib
from fractions import Fraction
from hashlib import sha256
import io
from itertools import product
import json
from pathlib import Path
import tempfile
import unittest

from audit_ft1 import extract
from candidate_rule import HERE, compare, load_rule, main, replay_fixtures
from test_audit_ft1 import fixture, html


class Candidate(unittest.TestCase):
    def setUp(self):
        self.rule = load_rule()

    def test_frozen_cases(self):
        self.assertEqual(replay_fixtures(self.rule), 16)

    def test_integer_oracle_full_tenths_grid_and_monotonicity(self):
        values = {}
        for a, b, c, d in product(range(11), repeat=4):
            score400 = 40*a - 20*b - 20*c - b*c + 20*d
            wanted = "STAY" if score400 >= 160 else "TURN" if score400 >= 40 else "ESCALATE"
            key = (a, b, c, d)
            score, label = self.rule.evaluate([f"{n//10}.{n%10}" for n in key])
            self.assertEqual((score, label), (Fraction(score400, 400), wanted))
            values[key] = score
        edges = 0
        for key, score in values.items():
            for axis, direction in enumerate((1, -1, -1, 1)):
                if key[axis] < 10:
                    neighbor = list(key)
                    neighbor[axis] += 1
                    self.assertGreater(direction * (values[tuple(neighbor)] - score), 0)
                    edges += 1
        self.assertEqual((len(values), edges), (14641, 53240))

    def test_refuse_invalid_inputs(self):
        for val in ("1.000000000001", "-0.000000000001", "NaN", "1e-1", "0.1234567890123", 0.1, True):
            with self.subTest(val=val), self.assertRaises(ValueError):
                self.rule.evaluate([val, "0", "0", "0"])

    def test_pinned_candidate_refuses_resealed_config_changes(self):
        with tempfile.TemporaryDirectory() as tmp:
            path = Path(tmp) / "candidate-rule-v0.1.json"
            original = (HERE / path.name).read_text()
            path.write_text(original.replace('"0.40"', '"0.41"'))
            with self.assertRaises(ValueError):
                load_rule(Path(tmp))

    def test_descriptive_comparison_and_pinned_source(self):
        _, rows = fixture()
        raw = html(rows)
        result = compare(self.rule, extract(raw)[0])
        # 0.50 - .05 - .05 - .0025 = .3975, unrounded TURN rather than STAY.
        self.assertEqual(result["recorded_to_candidate"]["TURN"]["TURN"], 1728)
        self.assertEqual(result["scores_equal_as_printed"], 0)
        with tempfile.TemporaryDirectory() as tmp:
            path = Path(tmp) / "synthetic.html"
            path.write_bytes(raw)
            args = ["--atlas", str(path), "--source-sha256"]
            out, err = io.StringIO(), io.StringIO()
            with contextlib.redirect_stdout(out), contextlib.redirect_stderr(err):
                self.assertEqual(main(args + ["0"*64]), 2)
            self.assertEqual(out.getvalue(), "")
            with contextlib.redirect_stdout(out):
                self.assertEqual(main(args + [sha256(raw).hexdigest()]), 0)
            replay = json.loads(out.getvalue())
            self.assertEqual(replay["authority"], "none")
            self.assertEqual(replay["historical_rule_fidelity"], "NOT_EVALUATED")
            self.assertEqual(replay["atlas_comparison"], result)


if __name__ == "__main__":
    unittest.main()
