import copy
import json
from pathlib import Path
import tempfile
import subprocess
import sys
import unittest

import verify_handoff as v


def make_packet():
    m = {"schema": v.MANIFEST_SCHEMA, "repo": "Example/Workforce", "source_sha": "a" * 40,
         "path": "docs/worker-custody.md", "objective": "Document the review handoff.",
         "title": "Local custody", "body": "Observe state.\n\nRetain café evidence.",
         "max_bytes": 4096, "max_ms": 5000, "max_workers": 1, "network": "DENY",
         "operations": list(v.OPERATIONS), "prohibitions": list(v.PROHIBITIONS),
         "gates": list(v.GATES), "expires_at": 1796672000, "roles": list(v.ROLES)}
    a = {"path": m["path"], "text": f'# {m["title"]}\n\n{m["body"]}\n'}
    a["sha256"] = v.digest(a["text"].encode())
    pin = v.digest(v.canonical(m))
    return {"schema": v.SCHEMA, "mission_id": pin, "manifest_sha256": pin, "manifest": m,
            "artifact": a, "receipt": {"verifier": "workforce-static-v1", "artifact_sha256": a["sha256"],
                                      "manifest_sha256": pin, "checks": list(v.RECEIPT_CHECKS)},
            "ledger_head": "d" * 64, "authority": "NONE"}


class IndependentHandoffTests(unittest.TestCase):
    def setUp(self):
        self.packet = make_packet()
        self.raw = v.canonical(self.packet)
        self.pin = v.digest(self.raw)
        self.manifest_pin = self.packet["manifest_sha256"]

    def verify(self, raw, manifest_pin=None, packet_pin=None):
        return v.verify_packet(raw, packet_pin or v.digest(raw), manifest_pin or self.manifest_pin)

    def reseal(self, p):
        m = p["manifest"]
        p["manifest_sha256"] = p["mission_id"] = v.digest(v.canonical(m))
        a = p["artifact"]
        a.update(path=m["path"], text=f'# {m["title"]}\n\n{m["body"]}\n')
        a["sha256"] = v.digest(a["text"].encode())
        p["receipt"].update(artifact_sha256=a["sha256"], manifest_sha256=p["manifest_sha256"])
        return v.canonical(p), p["manifest_sha256"]

    def test_utf8_canonical_digest_and_historical_expiry(self):
        raw = json.dumps(self.packet, indent=2, ensure_ascii=True).encode()
        result = self.verify(raw)
        self.assertEqual(result["result"], "MATCHED_OFFLINE")
        self.assertEqual(result["authority"], "NONE")
        self.assertEqual(result["manifest_sha256"], self.manifest_pin)
        earlier = copy.deepcopy(self.packet)
        earlier["manifest"]["expires_at"] = 1
        raw, mp = self.reseal(earlier)
        self.assertEqual(self.verify(raw, mp)["result"], "MATCHED_OFFLINE")

    def test_actual_outer_pin_detects_whitespace_mutation(self):
        with self.assertRaisesRegex(v.Refusal, "external SHA"):
            self.verify(self.raw + b" ", packet_pin=self.pin)

    def test_external_manifest_pin_blocks_coherently_resealed_objective(self):
        self.packet["manifest"]["objective"] = "Reinterpreted objective."
        raw, _ = self.reseal(self.packet)
        with self.assertRaisesRegex(v.Refusal, "external binding"):
            self.verify(raw)

    def test_forged_authority_and_receipt(self):
        for field, value in [("authority", "WRITE"), ("schema", "other"), ("mission_id", "not-a-digest")]:
            with self.subTest(field=field):
                p = copy.deepcopy(self.packet)
                p[field] = value
                with self.assertRaises(v.Refusal):
                    self.verify(v.canonical(p))
        self.packet["receipt"]["checks"].remove("authority_none")
        with self.assertRaisesRegex(v.Refusal, "verification gates"):
            self.verify(v.canonical(self.packet))

    def test_path_traversal_scope_and_unreviewed_capabilities_even_when_resealed(self):
        attacks = [("path", "docs/../README.md"), ("path", "docs/a/b.md"),
                   ("path", "docs/Upper.md"), ("path", "docs/con.md"), ("repo", "./valid"), ("repo", "https://example.test/team/repo"),
                   ("source_sha", "0" * 40), ("max_ms", True), ("max_workers", 2),
                   ("max_bytes", 4097), ("network", "ALLOW"),
                   ("operations", [*v.OPERATIONS, "repository_write"]),
                   ("prohibitions", v.PROHIBITIONS[:-1])]
        for key, value in attacks:
            with self.subTest(key=key, value=value):
                p = copy.deepcopy(self.packet)
                p["manifest"][key] = value
                raw, mp = self.reseal(p)
                with self.assertRaises(v.Refusal):
                    self.verify(raw, mp)

    def test_markdown_urls_links_controls_and_active_syntax_even_when_resealed(self):
        for body in ("<img>", "`code`", "HTTPS://example.test", "[name](doc.md)", "~~~\ncode\n~~~",
                     "    run", "bad\rline", "escaped\x7f", "escaped\x85"):
            with self.subTest(body=body):
                p = copy.deepcopy(self.packet)
                p["manifest"]["body"] = body
                raw, mp = self.reseal(p)
                with self.assertRaises(v.Refusal):
                    self.verify(raw, mp)

    def test_artifact_exact_bytes_and_unknown_fields(self):
        self.packet["artifact"]["text"] += "Changed."
        self.packet["artifact"]["sha256"] = v.digest(self.packet["artifact"]["text"].encode())
        self.packet["receipt"]["artifact_sha256"] = self.packet["artifact"]["sha256"]
        with self.assertRaisesRegex(v.Refusal, "Markdown scope"):
            self.verify(v.canonical(self.packet))
        self.packet = make_packet()
        self.packet["manifest"]["nonce"] = "unrecognized"
        with self.assertRaisesRegex(v.Refusal, "manifest fields"):
            self.verify(v.canonical(self.packet))

    def test_duplicate_keys_utf8_and_nonstandard_number(self):
        for raw in (self.raw.replace(b'"authority":"NONE"', b'"authority":"WRITE","authority":"NONE"'),
                    self.raw.replace(b'"max_ms":5000', b'"max_ms": NaN'),
                    b'\xff' + self.raw, self.raw.replace(b'"authority":"NONE"', rb'"authority":"\ud800"'),
                    b" " * (v.MAX_PACKET + 1)):
            with self.subTest(category=raw[:20]), self.assertRaises(v.Refusal):
                self.verify(raw)

    def test_cli_prints_bound_witness_not_private_contents(self):
        with tempfile.TemporaryDirectory() as tmp:
            picked = Path(tmp) / "packet.json"
            picked.write_bytes(self.raw)
            cmd = [sys.executable, str(Path(v.__file__)), str(picked),
                   "--packet-sha256", self.pin, "--manifest-sha256", self.manifest_pin]
            good = subprocess.run(cmd, capture_output=True, text=True, check=True)
            self.assertEqual(json.loads(good.stdout)["result"], "MATCHED_OFFLINE")
            self.assertNotIn(self.packet["manifest"]["body"], good.stdout)
            wrong = subprocess.run([*cmd[:-1], "1" * 64], capture_output=True, text=True)
            self.assertNotEqual(wrong.returncode, 0)
            self.assertFalse(wrong.stdout)

    def test_input_requires_regular_bounded_file(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            precise = root / "packet"
            precise.write_bytes(self.raw)
            self.assertEqual(v.read_regular(precise), self.raw)
            with self.assertRaises(v.Refusal):
                v.read_regular(root)
            precise.write_bytes(b" " * (v.MAX_PACKET + 1))
            with self.assertRaises(v.Refusal):
                v.read_regular(precise)
            try:
                linked = root / "linked"
                linked.symlink_to(precise)
            except OSError:
                return
            with self.assertRaises(v.Refusal):
                v.read_regular(linked)


if __name__ == "__main__":
    unittest.main()
