"""Offline tests. No Windows executable or network connection is needed."""
import io
import json
from pathlib import Path
import tempfile
import unittest
import zipfile

import package_candidate as kit
import sampling_reference
import verify_installed as installed


class TestCandidate(unittest.TestCase):
    def test_reference_identity(self):
        parts = kit.assets()
        self.assertEqual(kit.BUILD["pr_head"], installed.HEAD)
        self.assertEqual(kit.BUILD["sha256"][kit.APP], installed.APP)
        self.assertEqual(kit.BUILD["sha256"][kit.WORKER], installed.WORKER)
        self.assertNotEqual(kit.BUILD["standalone_sha256"], installed.APP)
        self.assertIs(kit.BUILD["field_accepted"], False)
        self.assertIs(kit.BUILD["signed"], False)
        data = json.loads(parts["sampling-v1.json"])
        checkpoint = sampling_reference.encode(sampling_reference.reference(data))
        self.assertIn(kit.sha(checkpoint).encode(), parts["Check-WaveLab.ps1"])
        self.assertIn(kit.sha(parts["sampling-v1.json"]).encode(), parts["Check-WaveLab.ps1"])

    def test_static_kit_repeats_and_hashes_every_member(self):
        parts = {kit.SETUP: b"synthetic test only", **kit.assets()}
        result = kit.package(parts)
        self.assertEqual(result, kit.package(parts))
        with zipfile.ZipFile(io.BytesIO(result)) as z:
            self.assertIsNone(z.testzip())
            self.assertEqual(len(z.namelist()), len(parts)+1)
            sums = z.read("SHA256SUMS.txt").decode().splitlines()
            self.assertEqual(sums, [f"{kit.sha(z.read(name))}  {name}" for name in sorted(parts)])
        with zipfile.ZipFile(io.BytesIO(kit.package(parts, recovery=True))) as z:
            self.assertFalse(any(name.lower().endswith(".exe") for name in z.namelist()))
            self.assertIn(kit.ARCHIVE_SHA.encode(), z.read("Recover-Installer.ps1"))
            self.assertIn(kit.BUILD["sha256"][kit.SETUP].encode(), z.read("Recover-Installer.ps1"))
        with self.assertRaises(ValueError):
            kit.package({**parts, kit.APP: b"second executable"})

    def test_wrong_package_rejected_before_extraction(self):
        with tempfile.TemporaryDirectory() as temp:
            path = Path(temp)/"fixture.zip"
            path.write_bytes(b"wrong bytes")
            with self.assertRaisesRegex(ValueError, "Wrong artifact size"):
                kit.payload(path, "must-not-be-called")
            with self.assertRaisesRegex(ValueError, "file hash"):
                installed.check_file(path, installed.WORKER)
        with self.assertRaises(ValueError):
            kit.verify_pe(b"not an executable", 0x8664)
        with self.assertRaisesRegex(ValueError, "Unexpected installer witness"):
            kit.verify_witness(b'{"field_accepted":true}')

    def test_refuse_forged_scope_and_wrong_catalog(self):
        for changes in [{"authority":"write"}, {"native_sha256":"0"*64}, {"models":[]}]:
            def respond(request):
                response = dict(authority="none", backend="rust-cpu", native_sha256=installed.NATIVE,
                                source_sha=installed.UPSTREAM, models=[])
                return 0, json.dumps({**response, **changes}).encode(), b""
            with self.assertRaises(ValueError):
                installed.fixtures(respond, {}, installed.NATIVE)


if __name__ == "__main__":
    unittest.main()
