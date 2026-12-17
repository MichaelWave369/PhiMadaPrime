import sys
import tempfile
from pathlib import Path
import unittest

from pdfphi_mission import ENV, MAX_LOG, PLAN_SHA, digest, encode, inspect, safe_path, tested_step, write_new


class PDFPhiMissionReceiptTests(unittest.TestCase):
    def test_refuses_path_traversal_or_windows_aliases(self):
        for path in ("../escape", "nested/../../escape", "nested//alias",
                     "/outside", "nested/.git/config", "windows\\alias", "drive:c"):
            self.assertFalse(safe_path(path))
        self.assertTrue(safe_path("tests/document-import.browser.ts"))

    def test_no_receipt_or_altered_log_never_replays(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            reservation = encode({"planSha": PLAN_SHA})
            write_new(root / "reservation.json", reservation)
            self.assertEqual(inspect(root)["status"], "HELD")
            self.assertFalse((root / "receipt.json").exists())
            log = b"synthetic failed test"
            patch = b"synthetic fixed patch"
            write_new(root / "candidate.patch", patch)
            write_new(root / "core.log", log)
            result = {"status": "FAILED", "authority": "none", "reservationSha": digest(reservation),
                      "patchSha": digest(patch), "steps": [
                          {"name": "core", "logSha": digest(log), "exit": 1, "stop": None}
                      ]}
            receipt = {"body": result, "sha256": digest(encode(result))}
            write_new(root / "receipt.json", encode(receipt))
            self.assertEqual(inspect(root), receipt)
            (root / "core.log").write_bytes(b"tampered")
            self.assertEqual(inspect(root)["status"], "HELD")

    def test_does_not_allow_unverified_success_or_overwrite(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            reservation = encode({"planSha": PLAN_SHA})
            patch = b"fixture"
            write_new(root / "reservation.json", reservation)
            write_new(root / "candidate.patch", patch)
            with self.assertRaises(FileExistsError):
                write_new(root / "reservation.json", b"novel")
            result = {"status": "REVIEW_READY", "authority": "none",
                      "reservationSha": digest(reservation), "patchSha": digest(patch), "steps": []}
            write_new(root / "receipt.json", encode({"body": result, "sha256": digest(encode(result))}))
            self.assertEqual(inspect(root)["status"], "HELD")


    @unittest.skipUnless(sys.platform.startswith("linux"), "Linux lab process semantics")
    def test_owned_test_process_deadline_and_output_bound(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            data, step = tested_step(Path(sys.executable), ("-c", "import time;time.sleep(10)"),
                                     root, ENV, .1)
            self.assertEqual(data, b"")
            self.assertEqual(step["stop"], "DEADLINE")
            self.assertNotEqual(step["exit"], 0)
            data, step = tested_step(Path(sys.executable), ("-c", "print('x'*300000)"),
                                     root, ENV, 3)
            self.assertEqual(step["stop"], "OUTPUT_LIMIT")
            self.assertLessEqual(len(data), MAX_LOG)
