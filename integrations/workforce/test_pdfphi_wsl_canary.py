"""Refusal tests only. The WaveLab field fixture is qualified separately."""
import hashlib
import json
import os
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest

SCRIPT = Path(__file__).with_name("pdfphi_wsl_canary.py").resolve()
NONCE = "a" * 32


@unittest.skipUnless(sys.platform == "linux" and os.geteuid() != 0, "non-root Linux worker")
class CanaryTests(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.home = Path(self.tmp.name)
        req = json.dumps(dict(authority="none", nonce=NONCE,
                              schema="phimada.wsl.integrated.fixture.v1"),
                         sort_keys=True, separators=(",", ":")).encode()
        self.digest = hashlib.sha256(req).hexdigest()

    def candidate(self, suffix="b", mode=0o700):
        home = self.home / (".phimada-p02-qualification-" + suffix * 32)
        home.mkdir(mode=mode)
        node = home / "candidate-ubuntu-profile-v1" / "node"
        node.parent.mkdir()
        # Would expose an early launch if mistakenly accepted before validation.
        node.write_text("#!/bin/sh\nexit 77\n")
        node.chmod(0o700)
        return home

    def sent(self, mode="once", nonce=NONCE, digest=None):
        return subprocess.run([sys.executable, "-I", "-S", "-B", str(SCRIPT),
                               mode, nonce, self.digest if digest is None else digest],
                              env={"HOME": str(self.home), "PATH": "/usr/bin:/bin"},
                              capture_output=True, text=True, timeout=5)

    def require_refusal(self, run, marker):
        self.assertNotEqual(run.returncode, 0)
        self.assertEqual(run.stdout, "")
        self.assertIn(marker, run.stderr)

    def test_does_not_expose_recovery_or_paths_to_invocation(self):
        self.require_refusal(self.sent(mode="recover"), "REFUSED_RUNTIME")
        self.require_refusal(self.sent(nonce="../inert"), "REFUSED_RUNTIME")
        self.assertEqual(list(self.home.iterdir()), [])

    def test_absent_loose_or_ambiguous_profile_is_refused(self):
        self.require_refusal(self.sent(), "REFUSED_PROFILE")
        self.candidate(mode=0o755)
        self.require_refusal(self.sent(), "REFUSED_PROFILE")
        self.candidate(suffix="c")
        self.candidate(suffix="d")
        self.require_refusal(self.sent(), "REFUSED_PROFILE")

    def test_digest_mismatch_does_not_create_claim(self):
        home = self.candidate()
        self.require_refusal(self.sent(digest="0"*64), "REFUSED_REQUEST")
        self.assertFalse((home / ("integrated-canary-" + NONCE)).exists())

    def test_preexisting_claim_is_never_replaced(self):
        home = self.candidate()
        claim = home / ("integrated-canary-" + NONCE)
        claim.mkdir()
        marker = claim / "request.json"
        marker.write_bytes(b"keep original")
        self.require_refusal(self.sent(), "REFUSED_DUPLICATE")
        self.assertEqual(marker.read_bytes(), b"keep original")
