"""Compare real Rust/NumPy numerical outputs on pinned weights, not archived benchmarks."""
import json
from pathlib import Path
import sys
import unittest

import numpy as np

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE / "reference"))
import office_worker as office

class NumericalParity(unittest.TestCase):
    def test_all_ten_heads(self):
        native, _ = office.native_engine()
        rng = np.random.default_rng(369)
        widths = {("designer", "designer"): 32, ("designer", "critic"): 13}
        widths.update({(name, name): domain.input_size for name, domain in office.DOMAINS.items()})
        observed = {}
        for (name, head), width in widths.items():
            with self.subTest(head=head):
                matrix = np.vstack([np.zeros(width), rng.uniform(-1, 1, size=(32, width))]).astype(np.float32)
                compiled = office.load(name, native)
                baseline = office.load(name, None)
                if name == "designer":
                    first, second = compiled.predict(head, matrix), baseline.predict(head, matrix)
                else:
                    first, second = compiled.predict(matrix), baseline.predict(matrix)
                self.assertEqual(first.shape, second.shape)
                self.assertTrue(np.isfinite(first).all())
                error = float(np.max(np.abs(first - second)))
                self.assertLessEqual(error, 3e-6)
                observed[head] = {"rows": len(matrix), "max_abs_difference": error}
        print(json.dumps(observed, sort_keys=True))

if __name__ == "__main__":
    unittest.main()
