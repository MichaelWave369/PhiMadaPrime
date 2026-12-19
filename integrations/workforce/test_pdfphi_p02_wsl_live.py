"""Isolated P02 wire refusal tests. Never start a real checkout."""
import io
import json
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

import pdfphi_p02_wsl_live as live
from pdfphi_handoff import resolve_request
from pdfphi_mission import digest, encode
from pdfphi_p02_plan import PLAN, SCHEMA


class RealWSLTests(unittest.TestCase):
    def test_live_schema_is_not_accepted_by_the_manual_lane(self):
        req = encode({"authority": "none", "base": PLAN["base"], "candidate": PLAN["candidate"],
                      "expires": 910, "id": "12345678-1234-4123-8123-123456789abc", "issued": 10,
                      "planSha": digest(encode(PLAN)), "repository": PLAN["repository"],
                      "schema": "phimada.office.pdfphi-wsl-request.v1"})
        with tempfile.TemporaryDirectory() as tmp:
            p = Path(tmp) / "request.json"
            p.write_bytes(req)
            with self.assertRaises(ValueError):
                resolve_request(p, digest(req), now=11, plan=PLAN, schema=SCHEMA)
            self.assertEqual(resolve_request(p, digest(req), now=11, plan=PLAN,
                schema="phimada.office.pdfphi-wsl-request.v1")["sha256"], digest(req))

    def test_probe_wire_cannot_carry_a_request(self):
        wire = {"request": "", "outer": "fixed", "modules": {key: "#" for key in live.MODULES}}
        for request in ("", "not a probe"):
            wire["request"] = request
            raw = json.dumps(wire).encode()
            with patch.object(live.sys, "stdin", io.TextIOWrapper(io.BytesIO(raw))):
                if request:
                    with self.assertRaises(ValueError):
                        live.read_wire("probe", "-", live.digest(raw))
                else:
                    self.assertEqual(live.read_wire("probe", "-", live.digest(raw))[1], b"")

    def test_tamper_or_extra_module_fails(self):
        wire = {"request": "sample", "outer": "fixed", "modules": {key: "#" for key in live.MODULES}}
        request_pin = live.digest(b"sample")
        for add, corrupt in ((False, True), (True, False)):
            value = {**wire, "modules": dict(wire["modules"])}
            if add:
                value["modules"]["../evil.py"] = ""
            raw = json.dumps(value).encode()
            with patch.object(live.sys, "stdin", io.TextIOWrapper(io.BytesIO(raw))), self.assertRaises(ValueError):
                live.read_wire("once", request_pin, "0"*64 if corrupt else live.digest(raw))

    def test_worker_cannot_continue_in_host_network_namespace(self):
        with patch.object(live.os, "readlink", return_value="net:[same]"), self.assertRaises(ValueError):
            live.sandbox_check("net:[same]")
