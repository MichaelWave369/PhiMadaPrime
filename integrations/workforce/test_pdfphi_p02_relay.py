"""Synthetic transport and receipt cases. Never launches the PDFPhi test runner."""
import json
import os
from pathlib import Path
from tempfile import TemporaryDirectory
import time
import unittest
from unittest.mock import patch

import pdfphi_p02_relay as relay
from pdfphi_mission import digest, encode

PATCH = b"synthetic test-only patch for transport"
PLAN = {**relay.PLAN, "patch_sha256": digest(PATCH)}
PLAN_SHA = digest(encode(PLAN))


@unittest.skipUnless(os.name == "posix", "Linux relay fixtures")
class P02RelayTests(unittest.TestCase):
    def setUp(self):
        box = self.enterContext(TemporaryDirectory())
        parent = Path(box).resolve()
        self.mail, self.trusted, self.repo = (
            parent / name for name in ("pdfphi-mailbox-v3", "trusted", "source")
        )
        for path in (self.mail, self.trusted, self.repo, self.repo / "node_modules"):
            path.mkdir(mode=0o700)
        self.request = self.mail / "request.json"
        self.return_path = self.mail / "return.json"
        self.raw = self.write_request()
        self.sha = digest(self.raw)
        self.enterContext(patch.multiple(relay, PLAN=PLAN, PLAN_SHA=PLAN_SHA))
        self.enterContext(patch.object(relay, "pinned_tool", side_effect=lambda p, _: p))
        self.fake = self.enterContext(patch.object(relay, "run", side_effect=self.seal))
        self.finish = "REVIEW_READY"

    def write_request(self, **changes):
        now = int(time.time())
        raw = encode({"schema": relay.SCHEMA, "authority": "none", "base": PLAN["base"],
                      "candidate": PLAN["candidate"], "issued": now - 2, "expires": now + 898,
                      "repository": PLAN["repository"], "planSha": PLAN_SHA,
                      "id": "e7fbfc8c-880d-4e06-bf68-485d4813bc58", **changes})
        self.request.write_bytes(raw)
        return raw

    def seal(self, repo, root, deps, node, chromium, approval, *, request, plan):
        self.assertEqual(approval, PLAN_SHA)
        self.assertEqual(request["sha256"], self.sha)
        root.mkdir(mode=0o700)
        reservation = encode({"planSha": PLAN_SHA, "candidate": PLAN["candidate"],
                              "requestSha": self.sha, "node": "fixture", "chromium": "fixture"})
        (root / "reservation.json").write_bytes(reservation)
        (root / "candidate.patch").write_bytes(PATCH)
        steps = []
        for name, _, _ in PLAN["steps"]:
            log = ("synthetic " + name).encode()
            (root / (name + ".log")).write_bytes(log)
            steps.append({"name": name, "exit": int(self.finish == "FAILED"),
                          "stop": None, "duration_ms": 0, "logSha": digest(log)})
            if self.finish == "FAILED":
                break
        body = {"authority": "none", "status": self.finish, "patchSha": digest(PATCH),
                "reservationSha": digest(reservation), "steps": steps}
        (root / "receipt.json").write_bytes(encode({"body": body, "sha256": digest(encode(body))}))

    def once(self, sha=None):
        return relay.once(self.mail, self.trusted, sha or self.sha, self.repo, self.repo, self.repo)

    def recover(self):
        return relay.recover(self.mail, self.trusted, self.sha)

    def test_one_run_returns_packet_and_cold_recovery_does_not_launch(self):
        self.assertEqual(self.once()["runStatus"], "REVIEW_READY")
        packet = self.return_path.read_bytes()
        self.assertEqual(json.loads(packet)["schema"], "phimada.office.pdfphi-return.v1")
        self.assertEqual(self.recover()["packetSha"], digest(packet))
        with self.assertRaisesRegex(ValueError, "already used|occupied"):
            self.once()
        self.fake.assert_called_once()

    def test_wrong_expired_and_resealed_authority_refused_before_relay_claim(self):
        with self.assertRaisesRegex(ValueError, "approved digest"):
            self.once("0" * 64)
        for fields in ({"authority": "dispatch"}, {"issued": 1000, "expires": 1900},
                       {"schema": "phimada.office.pdfphi-request.v2"}):
            raw = self.write_request(**fields)
            with self.assertRaises(ValueError):
                self.once(digest(raw))
        self.fake.assert_not_called()
        self.assertFalse((self.trusted / relay.CLAIM).exists())

    def test_interruption_never_queues_again_or_creates_success(self):
        self.fake.side_effect = InterruptedError("synthetic interruption")
        with self.assertRaises(InterruptedError):
            self.once()
        self.assertTrue((self.trusted / relay.CLAIM).is_file())
        self.assertFalse(self.return_path.exists())
        with self.assertRaises(OSError):
            self.recover()
        with self.assertRaisesRegex(ValueError, "occupied"):
            self.once()
        self.fake.assert_called_once()

    def test_failed_job_is_returned_with_failure_status(self):
        self.finish = "FAILED"
        self.assertEqual(self.once()["runStatus"], "FAILED")
        self.assertEqual(self.recover()["runStatus"], "FAILED")
        self.fake.assert_called_once()

    def test_replaced_mailbox_request_blocks_delivery_after_run(self):
        def changed_during_run(*args, **kwargs):
            self.seal(*args, **kwargs)
            self.write_request(id="2a3f244f-7465-4b7e-9260-8eee7081e33e")
        self.fake.side_effect = changed_during_run
        with self.assertRaisesRegex(ValueError, "approved digest"):
            self.once()
        self.assertFalse(self.return_path.exists())
        self.request.write_bytes(self.raw)
        self.assertEqual(self.recover()["runStatus"], "REVIEW_READY")
        self.fake.assert_called_once()

    def test_occupied_or_linked_return_is_never_overwritten(self):
        foreign = self.trusted / "foreign"
        foreign.write_bytes(b"unchanged")
        self.return_path.symlink_to(foreign)
        with self.assertRaisesRegex(ValueError, "occupied"):
            self.once()
        self.fake.assert_not_called()
        self.assertEqual(foreign.read_bytes(), b"unchanged")

    def test_altered_local_evidence_refuses_a_return(self):
        self.once()
        initial = self.return_path.read_bytes()
        (self.trusted / relay.SESSION / "core.log").write_bytes(b"tampered")
        with self.assertRaisesRegex(ValueError, "terminal receipt"):
            self.recover()
        self.assertEqual(self.return_path.read_bytes(), initial)
        self.fake.assert_called_once()

    def test_contending_claims_make_exactly_one_reservation(self):
        from concurrent.futures import ThreadPoolExecutor
        from threading import Barrier
        gate = Barrier(2)
        def contender():
            gate.wait(timeout=3)
            try:
                relay.claim(self.trusted, self.sha)
                return "CLAIMED"
            except FileExistsError:
                return "REFUSED"
        with ThreadPoolExecutor(2) as pool:
            results = list(pool.map(lambda _: contender(), (1, 2)))
        self.assertCountEqual(results, ("CLAIMED", "REFUSED"))
        self.assertEqual(json.loads((self.trusted / relay.CLAIM).read_bytes())["requestSha"], self.sha)
        self.fake.assert_not_called()

    def test_group_readable_and_wrong_version_mailboxes_refuse_before_claim(self):
        self.mail.chmod(0o750)
        with self.assertRaisesRegex(ValueError, "mode 0700"):
            self.once()
        other = self.mail.with_name("pdfphi-mailbox-v2")
        other.mkdir(mode=0o700)
        with self.assertRaisesRegex(ValueError, "fixed P02 v3"):
            relay.once(other, self.trusted, self.sha, self.repo, self.repo, self.repo)
        self.fake.assert_not_called()
