import tempfile
from pathlib import Path
import unittest

from pdfphi_handoff import resolve_request, SCHEMA
from pdfphi_mission import BASE, CANDIDATE, PLAN, PLAN_SHA, digest, encode


class OfficeHandoffTests(unittest.TestCase):
    def control(self, path, **changes):
        data = {"schema": SCHEMA, "authority": "none", "base": BASE,
                "candidate": CANDIDATE, "expires": 1900, "issued": 1000,
                "repository": PLAN["repository"], "planSha": PLAN_SHA,
                "id": "e7fbfc8c-880d-4e06-bf68-485d4813bc58", **changes}
        raw = encode(data)
        path.write_bytes(raw)
        return digest(raw)

    def test_exact_valid_request_and_independently_supplied_digest(self):
        with tempfile.TemporaryDirectory() as tmp:
            p = Path(tmp) / "request.json"
            h = self.control(p)
            self.assertEqual(resolve_request(p, h, now=1000), {"expires": 1900, "sha256": h})
            with self.assertRaisesRegex(ValueError, "approved"):
                resolve_request(p, "0" * 64, now=1000)
            for now in (999, 1900):
                with self.assertRaisesRegex(ValueError, "Expired|future"):
                    resolve_request(p, h, now=now)

    def test_refuses_resealed_scope_expansion_and_noncanonical_bytes(self):
        with tempfile.TemporaryDirectory() as tmp:
            p = Path(tmp) / "request.json"
            for wrong in ({"authority": "run"}, {"repository": "Other/repo"},
                          {"candidate": "0" * 40}, {"flags": ["launch"]},
                          {"expires": 1901}):
                h = self.control(p, **wrong)
                with self.assertRaises(ValueError):
                    resolve_request(p, h, now=1000)
            self.control(p)
            raw = p.read_bytes().replace(b'{"authority":', b'{"authority":"none","authority":')
            p.write_bytes(raw)
            with self.assertRaisesRegex(ValueError, "noncanonical"):
                resolve_request(p, digest(raw), now=1000)
