import hashlib
import json
import os
from pathlib import Path
import subprocess
import shutil
import tempfile
import sys
import unittest

HERE = Path(__file__).resolve().parent
ENV = {**os.environ, "PYTHONPATH": str(HERE / "reference")}
COMMAND = [str(Path(sys.argv.pop(1)).resolve())] if len(sys.argv) > 1 else [sys.executable, str(HERE / "office_worker.py")]

def call(request):
    return subprocess.run(COMMAND, input=json.dumps(request).encode(), capture_output=True, env=ENV, timeout=45)

class FoundryTest(unittest.TestCase):
    def test_all_nine_real_checkpoints(self):
        expected = json.loads((HERE.parent / "src-tauri/src/foundry-expected-manifests.json").read_bytes())
        pin = (HERE / "native-runtime/sha256.txt").read_text().strip()
        result = call({"operation":"catalog"})
        self.assertEqual(result.returncode, 0, result.stderr)
        catalog=json.loads(result.stdout)
        self.assertEqual(catalog["authority"],"none")
        self.assertEqual(catalog["backend"], "rust-cpu")
        self.assertEqual(catalog["native_sha256"], pin)
        self.assertEqual(catalog, json.loads(call({"operation": "catalog"}).stdout))
        self.assertEqual({m["id"]: m["manifest"] for m in catalog["models"]}, expected)
        self.assertEqual(len(catalog["models"]),9)
        self.assertEqual(sum(m["manifest"]["parameters"] for m in catalog["models"]),33676)
        for m in catalog["models"]:
            with self.subTest(model=m["id"]):
                result=call({"operation":"infer","specialist":m["id"],"brief":m["example"]})
                self.assertEqual(result.returncode,0,result.stderr)
                r=json.loads(result.stdout)
                self.assertTrue(r["structurally_valid"])
                self.assertEqual(r["backend"], "rust-cpu")
                self.assertEqual(r["native_sha256"], pin)
                self.assertEqual(r["proposal"]["artifact"]["schema"], m["manifest"]["artifact_schema"])
                self.assertEqual(r["proposal"]["model_version"], m["manifest"]["version"])
                for field, value in [("input_sha256", r["brief"]), ("artifact_sha256", r["proposal"]["artifact"])]:
                    raw = json.dumps(value, sort_keys=True, separators=(",", ":"), ensure_ascii=True,
                                     allow_nan=False).encode("ascii")
                    self.assertEqual(r["proposal"][field], hashlib.sha256(raw).hexdigest())
                self.assertFalse(r["dispatch_authority"])
                self.assertFalse(r["merge_authority"])
                self.assertEqual(r["proposal"]["checkpoint_sha256"],m["manifest"]["checkpoint_sha256"])
                self.assertEqual(r["proposal"]["authority"],"none")
                self.assertEqual(r["proposal"]["state"],"PROPOSED")
                self.assertEqual(r["schema"],"phimada.foundry.review.v1")
                self.assertEqual(r["export"] is None,m["id"] in ("scientist","orchestrator"))
    def test_isolated_runtime_and_checkpoint_failures(self):
        # Test only copies. Packaged inference is separately tested above.
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            worker = root / "office_worker.py"
            shutil.copy2(HERE / "office_worker.py", worker)
            shutil.copytree(HERE / "reference", root / "reference",
                            ignore=shutil.ignore_patterns("__pycache__"))
            shutil.copytree(HERE / "native-runtime", root / "native-runtime")
            env = {**os.environ, "PYTHONPATH": str(root / "reference")}
            request = b'{"operation":"catalog"}'
            def invoke():
                return subprocess.run([sys.executable, str(worker)], input=request,
                                      env=env, capture_output=True, timeout=20)
            pin = root / "native-runtime/sha256.txt"
            self.assertEqual(invoke().returncode, 0)
            original = pin.read_bytes()
            pin.write_bytes(b"0" * 64)
            self.assertNotEqual(invoke().returncode, 0)
            pin.write_bytes(original)
            name = "phidesigner-native.exe" if os.name == "nt" else "phidesigner-native"
            exe = root / "native-runtime" / name
            renamed = exe.with_suffix(".held")
            exe.rename(renamed)
            self.assertNotEqual(invoke().returncode, 0)
            renamed.rename(exe)
            with exe.open("ab") as f:
                f.write(b"modified evaluator")
            self.assertNotEqual(invoke().returncode, 0)
            shutil.copy2(HERE / "native-runtime" / name, exe)
            weights = root / "reference/runs/first-canvas/weights.json"
            with weights.open("ab") as f:
                f.write(b" ")
            self.assertNotEqual(invoke().returncode, 0)
            # A different genuine Foundry checkpoint must not substitute under this identity.
            shutil.copy2(root / "reference/runs/foundry-second-wave/architect/weights.json", weights)
            self.assertNotEqual(invoke().returncode, 0)
            shutil.copy2(HERE / "reference/runs/first-canvas/weights.json", weights)
            self.assertEqual(invoke().returncode, 0)

    def test_rejects_unapproved_operations_and_input(self):
        for request in [{"operation":"execute"},{"operation":"catalog","path":"x"},
                        {"operation":"infer","specialist":"../designer","brief":{}},
                        {"operation":"infer","specialist":"designer","brief":{}},
                        {"operation":"infer","specialist":"developer","brief":{},"authority":"merge"}]:
            self.assertNotEqual(call(request).returncode,0)

if __name__=="__main__":
    unittest.main()
