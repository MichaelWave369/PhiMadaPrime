import hashlib
import json
import os
from pathlib import Path
import subprocess
import sys
import unittest

HERE = Path(__file__).resolve().parent
ENV = {**os.environ, "PYTHONPATH": str(HERE / "reference")}
COMMAND = [str(Path(sys.argv.pop(1)).resolve())] if len(sys.argv) > 1 else [sys.executable, str(HERE / "office_worker.py")]

def call(request):
    return subprocess.run(COMMAND, input=json.dumps(request).encode(), capture_output=True, env=ENV, timeout=45)

class FoundryTest(unittest.TestCase):
    def test_all_nine_real_checkpoints(self):
        result = call({"operation":"catalog"})
        self.assertEqual(result.returncode, 0, result.stderr)
        catalog=json.loads(result.stdout)
        self.assertEqual(catalog["authority"],"none")
        self.assertEqual(len(catalog["models"]),9)
        self.assertEqual(sum(m["manifest"]["parameters"] for m in catalog["models"]),33676)
        for m in catalog["models"]:
            with self.subTest(model=m["id"]):
                result=call({"operation":"infer","specialist":m["id"],"brief":m["example"]})
                self.assertEqual(result.returncode,0,result.stderr)
                r=json.loads(result.stdout)
                self.assertTrue(r["structurally_valid"])
                self.assertFalse(r["dispatch_authority"])
                self.assertFalse(r["merge_authority"])
                self.assertEqual(r["proposal"]["checkpoint_sha256"],m["manifest"]["checkpoint_sha256"])
                self.assertEqual(r["proposal"]["authority"],"none")
                self.assertEqual(r["proposal"]["state"],"PROPOSED")
                self.assertEqual(r["schema"],"phimada.foundry.review.v1")
                self.assertEqual(r["export"] is None,m["id"] in ("scientist","orchestrator"))
    def test_rejects_unapproved_operations_and_input(self):
        for request in [{"operation":"execute"},{"operation":"catalog","path":"x"},
                        {"operation":"infer","specialist":"../designer","brief":{}},
                        {"operation":"infer","specialist":"designer","brief":{}},
                        {"operation":"infer","specialist":"developer","brief":{},"authority":"merge"}]:
            self.assertNotEqual(call(request).returncode,0)

if __name__=="__main__":
    unittest.main()
