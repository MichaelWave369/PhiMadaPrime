import copy
import importlib.util
import json
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest

ROOT = Path(__file__).resolve().parents[1]
SCRIPT = ROOT / "integrations" / "construct" / "propose_home_binding.py"
SPEC = importlib.util.spec_from_file_location("construct_room_binding", SCRIPT)
MOD = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(MOD)
RECEIPT = (ROOT / "integrations" / "construct" / "review-receipt.synthetic.json").read_bytes()


def to_bytes(obj):
    return json.dumps(obj, ensure_ascii=False).encode("utf-8")


def sources():
    # Generated synthetic roster. Does not correspond to the owner's registry.
    rooms = [{"id": f"{n:02d}", "name": "synthetic-room", "approved": False,
              "status": "PROPOSED_README_EVIDENCE_NOT_RUNTIME_QUALIFIED",
              "runtimeStatus": "NOT_QUALIFIED", "capabilityBindings": [], "modelBindings": []}
             for n in range(1, 37)]
    home = {"operation": "ΦHomeWeave369", "roomCount": 36, "rooms": rooms}
    construct = {"schema": "phi.home.construct.registry/1", "capability_id": "phi-construct",
                 "owner_authority": "NONE", "readiness": "OFFLINE_CANDIDATE",
                 "runtime_endpoint": None, "surface_kind": "local-preview",
                 "office_surface": {"id": "office-preview", "room_id": "17", "provisional": True},
                 "surfaces": [{"id": "office-preview", "room_id": "17"}],
                 "permissions": {k: False for k in MOD._PERMISSION_KEYS}}
    return home, construct


def propose(home, construct, receipt=RECEIPT, ack=True):
    return MOD.propose_room_binding(to_bytes(home), to_bytes(construct), receipt, local_private_ack=ack)


class ConstructRoomBindingTests(unittest.TestCase):
    def test_provisional_identity_never_becomes_room_binding(self):
        home, construct = sources()
        out = propose(home, construct)
        self.assertEqual(out["candidateRoomId"], "17")
        self.assertIsNone(out["homeRoomId"])
        self.assertEqual(out["state"], "PROPOSED_UNBOUND")
        self.assertEqual(out["authorization"], "NONE")
        for key in ("serviceBound", "runtimeAuthorized", "runtimeVerified",
                    "publicExportAuthorized", "persistenceAuthorized"):
            self.assertIs(out[key], False)
        self.assertNotIn("synthetic-room", json.dumps(out))
        self.assertEqual(out["sourceSha256"]["homeRegistry"], MOD.sha256(to_bytes(home)).hexdigest())

    def test_ack_requires_literal_true(self):
        home, construct = sources()
        for value in (False, None, 1, "yes"):
            with self.assertRaises(PermissionError):
                propose(home, construct, ack=value)

    def test_room_registry_mismatch_and_duplicate_id_rejected(self):
        for change in (lambda h: h.update(roomCount=35), lambda h: h["rooms"].pop(),
                       lambda h: h["rooms"][0].update(id="02"),
                       lambda h: h["rooms"][0].update(id=[])):
            home, construct = sources()
            change(home)
            with self.assertRaises(ValueError):
                propose(home, construct)

    def test_no_approval_existing_binding_or_runtime_promotion(self):
        for field, value in (("approved", True), ("approved", 0),
                             ("capabilityBindings", ["other"]), ("modelBindings", ["other"]),
                             ("runtimeStatus", "READY"), ("status", "APPROVED")):
            home, construct = sources()
            home["rooms"][16][field] = value
            with self.assertRaises(ValueError):
                propose(home, construct)

    def test_provisional_mapping_and_permission_negatives(self):
        for change in (lambda c: c["office_surface"].update(provisional=False),
                       lambda c: c["office_surface"].update(room_id="18"),
                       lambda c: c["surfaces"].append(copy.deepcopy(c["surfaces"][0])),
                       lambda c: c["permissions"].update(dispatch=True),
                       lambda c: c["permissions"].update(extra=False),
                       lambda c: c.update(runtime_endpoint="localhost"),
                       lambda c: c.pop("runtime_endpoint"),
                       lambda c: c.update(owner_authority="OWNER")):
            home, construct = sources()
            change(construct)
            with self.assertRaises(ValueError):
                propose(home, construct)

    def test_unsupported_receipts_rejected(self):
        home, construct = sources()
        r = json.loads(RECEIPT)
        for change in ({"authority": "execute"}, {"persistence": "approved"},
                       {"evidence": "observed"}, {"extra": "private"}, {"catalogSha256": "0" * 64}):
            with self.assertRaises(ValueError):
                propose(home, construct, to_bytes({**r, **change}))

    def test_malformed_oversized_and_duplicate_json_rejected(self):
        home, construct = sources()
        for bad in (b"{", b"null", b" " * (MOD._MAX_REGISTRY + 1),
                    b'{"operation":"ignored",' + to_bytes(home)[1:]):
            with self.assertRaises(ValueError):
                MOD.propose_room_binding(bad, to_bytes(construct), RECEIPT, local_private_ack=True)

    def test_cli_no_ack_or_missing_file_fails_without_stdout(self):
        with tempfile.TemporaryDirectory() as folder:
            root = Path(folder)
            home, construct = sources()
            for name, content in (("home.json", to_bytes(home)), ("construct.json", to_bytes(construct)),
                                  ("receipt.json", RECEIPT)):
                (root / name).write_bytes(content)
            args = [sys.executable, str(SCRIPT), "--home-registry", str(root / "home.json"),
                    "--construct-registry", str(root / "construct.json"), "--receipt", str(root / "receipt.json")]
            before = {p.name: p.read_bytes() for p in root.iterdir()}
            denied = subprocess.run(args, capture_output=True, check=False)
            self.assertEqual(denied.returncode, 2)
            self.assertEqual(denied.stdout, b"")
            ok = subprocess.run(args + ["--acknowledge-local-private"], capture_output=True, check=False)
            self.assertEqual(ok.returncode, 0)
            self.assertEqual(json.loads(ok.stdout)["state"], "PROPOSED_UNBOUND")
            self.assertEqual(before, {p.name: p.read_bytes() for p in root.iterdir()})
            (root / "home.json").unlink()
            denied = subprocess.run(args + ["--acknowledge-local-private"], capture_output=True, check=False)
            self.assertEqual(denied.returncode, 2)
            self.assertEqual(denied.stdout, b"")


if __name__ == "__main__":
    unittest.main()
