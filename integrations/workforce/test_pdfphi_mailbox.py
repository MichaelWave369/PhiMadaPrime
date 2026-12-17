import json
import os
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch

from pdfphi_handoff import SCHEMA, SESSION
from pdfphi_mailbox import directory, put, regular, take, write_once
from pdfphi_mission import BASE, CANDIDATE, PLAN, PLAN_SHA, digest, encode


class MailboxTest(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.root = Path(self.tmp.name)
        self.box = self.root / "mailbox"
        self.box.mkdir(mode=0o700)
        self.trusted = self.root / "trusted"
        self.trusted.mkdir(mode=0o700)
        self.raw = encode(dict(authority="none", base=BASE, candidate=CANDIDATE, expires=1900,
                               id="5ec60aaf-c24a-4022-a7d4-25cc5a2213f4", issued=1000,
                               planSha=PLAN_SHA, repository=PLAN["repository"], schema=SCHEMA))
        self.pin = digest(self.raw)

    def test_duplicate_stage_recovers_exact_bytes_not_authority(self):
        write_once(self.box, "request.json", self.raw)
        for _ in range(2):
            result = take(self.box, self.trusted, self.pin, 1050)
            self.assertEqual(result["authority"], "none")
        self.assertEqual((self.trusted / "mailbox-request.json").read_bytes(), self.raw)
        self.assertFalse((self.trusted / SESSION).exists())

    def test_wrong_pin_expiry_and_wrong_scope_leave_no_stage(self):
        write_once(self.box, "request.json", self.raw)
        with self.assertRaises(ValueError):
            take(self.box, self.trusted, "0"*64, 1050)
        with self.assertRaises(ValueError):
            take(self.box, self.trusted, self.pin, 1900)
        self.assertFalse((self.trusted / "mailbox-request.json").exists())
        invalid = self.raw.replace(b'"authority":"none"', b'"authority":"run"')
        (self.box / "request.json").write_bytes(invalid)
        with self.assertRaises(ValueError):
            take(self.box, self.trusted, digest(invalid), 1050)

    def test_no_link_fifo_or_partial_transfer(self):
        src = self.root / "other"
        src.write_bytes(self.raw)
        req = self.box / "request.json"
        req.symlink_to(src)
        with self.assertRaises(OSError): take(self.box, self.trusted, self.pin, 1050)
        req.unlink()
        os.mkfifo(req)
        with self.assertRaises(ValueError): regular(req, 2048)
        req.unlink()
        req.write_bytes(self.raw[:12])
        with self.assertRaises(ValueError): take(self.box, self.trusted, self.pin, 1050)
        link = self.root / "link"
        link.symlink_to(self.box, target_is_directory=True)
        with self.assertRaises(ValueError): directory(link)

    def test_never_replaces_different_bytes_or_links(self):
        write_once(self.box, "return.json", b"first")
        with self.assertRaises(ValueError):
            write_once(self.box, "return.json", b"second")
        self.assertEqual((self.box / "return.json").read_bytes(), b"first")
        dest = self.box / "linked"
        dest.symlink_to(self.box / "return.json")
        with self.assertRaises(OSError):
            write_once(self.box, "linked", b"first")

    def test_only_bound_runner_packet_moves_back(self):
        write_once(self.box, "request.json", self.raw)
        take(self.box, self.trusted, self.pin, 1050)
        run = self.trusted / SESSION
        run.mkdir()
        reservation = run / "reservation.json"
        reservation.write_text(json.dumps({"requestSha":"0"*64}))
        with self.assertRaises(ValueError): put(self.box, self.trusted, self.pin)
        self.assertFalse((self.box / "return.json").exists())
        reservation.write_text(json.dumps({"requestSha":self.pin}))
        # Transport fixture only; the separate end-to-end replay uses the real packer.
        with patch("pdfphi_mailbox.pack", return_value={"status":"synthetic"}) as packer:
            result = put(self.box, self.trusted, self.pin)
            packer.assert_called_once_with(run)
        self.assertEqual(result["packetSha"], digest((self.box / "return.json").read_bytes()))


if __name__ == "__main__":
    unittest.main()
