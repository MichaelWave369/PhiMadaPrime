"""Exercise the actual NumPy/OpenBLAS profile attestation in fresh processes."""
import os
from pathlib import Path
import subprocess
import sys
import unittest

from reproduce import CPU_DISPATCH, MATH_PROFILE


class MathProfileTests(unittest.TestCase):
    def check(self, core, disable):
        env = {k: v for k, v in os.environ.items() if not k.startswith(("OPENBLAS_", "NPY_"))}
        env.update(OPENBLAS_CORETYPE=core, OPENBLAS_NUM_THREADS="1",
                   NPY_DISABLE_CPU_FEATURES=disable, PYTHONDONTWRITEBYTECODE="1")
        return subprocess.run(
            [sys.executable, "-B", "-c",
             "import numpy; from reproduce import observed_math_profile; print(observed_math_profile(numpy)['id'])"],
            cwd=Path(__file__).resolve().parent, env=env, capture_output=True,
            text=True, timeout=10, check=False,
        )

    def test_pinned_profile_is_observed(self):
        result = self.check("Katmai", ",".join(CPU_DISPATCH))
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stdout.strip(), MATH_PROFILE["id"])

    def test_unexpected_actual_blas_kernel_is_refused(self):
        result = self.check("Nehalem", ",".join(CPU_DISPATCH))
        self.assertNotEqual(result.returncode, 0)
        self.assertIn("unexpected effective OpenBLAS kernel", result.stderr)

    def test_unpinned_simd_dispatch_is_refused(self):
        result = self.check("Katmai", "")
        self.assertNotEqual(result.returncode, 0)
        self.assertIn("NumPy CPU dispatch does not match", result.stderr)


if __name__ == "__main__":
    unittest.main()
