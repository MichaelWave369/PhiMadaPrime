"""Non-dispatch cases for the separately pinned P02 manual handoff."""
import json
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch

from pdfphi_handoff import resolve_request
from pdfphi_mission import digest, encode, inspect, run
from pdfphi_p02_plan import PLAN, SCHEMA, SESSION

PLAN_SHA = digest(encode(PLAN))


class P02HandoffTests(unittest.TestCase):
    def test_exact_request_and_retired_schema_refusal(self):
        defaults = {"schema": SCHEMA, "authority": "none", "base": PLAN["base"],
                    "candidate": PLAN["candidate"], "issued": 1000, "expires": 1900,
                    "repository": PLAN["repository"], "planSha": PLAN_SHA,
                    "id": "e7fbfc8c-880d-4e06-bf68-485d4813bc58"}
        with tempfile.TemporaryDirectory() as tmp:
            path = Path(tmp) / "request.json"
            raw = encode(defaults)
            path.write_bytes(raw)
            self.assertEqual(resolve_request(path, digest(raw), now=1001, plan=PLAN, schema=SCHEMA),
                             {"sha256": digest(raw), "expires": 1900})
            for value, now in [({"schema": "phimada.office.pdfphi-request.v2"}, 1001),
                               ({"candidate": "b976bb87e016bb65b2e53b618d37a128bea68803"}, 1001),
                               ({"authority": "dispatch"}, 1001), ({}, 1900)]:
                raw = encode({**defaults, **value})
                path.write_bytes(raw)
                with self.assertRaises(ValueError):
                    resolve_request(path, digest(raw), now=now, plan=PLAN, schema=SCHEMA)

    def test_approval_and_unresolved_reservation_are_fail_closed(self):
        with tempfile.TemporaryDirectory() as tmp:
            parent = Path(tmp).resolve()
            root = parent / SESSION
            with self.assertRaisesRegex(ValueError, "separate approved request"):
                run(parent, root, parent, parent, parent, PLAN_SHA, plan=PLAN)
            self.assertFalse(root.exists())
            root.mkdir()
            (root / "reservation.json").write_bytes(encode({"planSha": PLAN_SHA}))
            self.assertEqual(inspect(root, plan=PLAN)["status"], "HELD")
            with patch("pdfphi_mission.scope") as scope_mock, \
                    patch("pdfphi_mission.os.access", return_value=True), \
                    patch("pdfphi_mission.shutil.which", return_value="/usr/bin/pdftotext"), \
                    patch("pdfphi_mission.git", return_value=b"wrong patch"):
                tool = parent / "inert"
                tool.touch()
                scope_mock.return_value = ({}, {})
                with self.assertRaisesRegex(ValueError, "patch digest mismatch"):
                    run(parent, root, parent, tool, tool, PLAN_SHA,
                        request={"sha256": "1" * 64, "expires": 1900}, plan=PLAN)
            self.assertEqual(json.loads((root / "reservation.json").read_bytes()), {"planSha": PLAN_SHA})

    def test_same_reservation_cannot_execute_a_second_time(self):
        with tempfile.TemporaryDirectory() as tmp:
            parent = Path(tmp).resolve()
            root = parent / SESSION
            root.mkdir()
            tool = parent / "inert"
            tool.touch()
            (parent / "package-lock.json").write_bytes(b"fixture")
            deps = parent / "dependencies"
            deps.mkdir()
            with patch("pdfphi_mission.scope") as scope_mock, \
                    patch("pdfphi_mission.os.access", return_value=True), \
                    patch("pdfphi_mission.shutil.which", return_value="/usr/bin/pdftotext"), \
                    patch("pdfphi_mission.git", return_value=b"synthetic pinned patch"), \
                    patch("pdfphi_mission.tested_step") as execute:
                from pdfphi_mission import blob
                scope_mock.return_value = ({"package-lock.json": ("100644", blob(b"fixture"))}, {})
                plan = {**PLAN, "patch_sha256": digest(b"synthetic pinned patch")}
                with self.assertRaises(FileExistsError):
                    run(parent, root, deps, tool, tool, digest(encode(plan)),
                        request={"sha256": "1" * 64, "expires": 10**12}, plan=plan)
                execute.assert_not_called()
            self.assertEqual(list(root.iterdir()), [])
            self.assertEqual(inspect(root, plan=PLAN)["status"], "HELD")

    def test_runner_and_office_bind_the_same_plan(self):
        office = Path(__file__).resolve().parents[2]
        for file in ("src/pdfphi-office-return.mjs", "src-tauri/src/pdfphi_mailbox_ipc.rs"):
            text = (office / file).read_text()
            for pin in (PLAN["candidate"], PLAN_SHA, SCHEMA):
                self.assertIn(pin, text)
        self.assertIn(PLAN["patch_sha256"], (office / "src/pdfphi-office-return.mjs").read_text())
