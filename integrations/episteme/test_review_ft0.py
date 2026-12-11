import json
from pathlib import Path
from shutil import copytree
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import patch

import review_ft0 as r

HERE=Path(__file__).parent
PACKET=(HERE/"ft0-discovery-packet.json").read_bytes()

class TestOfflinePhiDiscovery(unittest.TestCase):
    def test_actual_pinned_review_and_repeat(self):
        a=r.review(PACKET)
        b=r.review(PACKET)
        self.assertEqual(a,b)
        self.assertEqual(r.canonical(a)+b"\n",(HERE/"ft0-discovery-review.json").read_bytes())
        c=a["plan"]["candidates"][0]
        self.assertEqual(c["current_evidence_stage"],"insufficient_evidence")
        self.assertEqual(c["evidence_index"]["eligible_support_ids"],[])
        self.assertEqual(len(c["collaborator_tasks"]),3)
        self.assertEqual(a["input_bundle_sha256"],a["plan"]["input_sha256"])
        self.assertEqual(a["authority"],"none")

    def test_changed_inputs_are_refused_before_upstream(self):
        mutations=[]
        for k,v in [("authority","dispatch"),("phidiscovery_revision","0"*40),
                    ("review_profile","live"),("artifact_path","external-file")]:
            value=json.loads(PACKET);value[k]=v
            mutations.append(r.canonical(value))
        value=json.loads(PACKET);value["receipt"]["statement"]="changed"
        mutations.append(r.canonical(value))
        value=json.loads(PACKET);value["receipt"]["mapping_sha256"]="0"*64
        mutations.append(r.canonical(value))
        mutations.extend([b" "*8193,b'{"authority":"dispatch","authority":"none"}',b"\xff"])
        with patch.object(r,"challenge_engine") as run:
            for candidate in mutations:
                with self.assertRaises(ValueError):r.review(candidate)
            run.assert_not_called()

    def test_edited_vendor_source_fails_closed(self):
        with TemporaryDirectory() as tmp:
            vendor=Path(tmp)/"vendor";copytree(r.VENDOR,vendor)
            child=vendor/"phidiscovery/challenge.py"
            child.write_bytes(child.read_bytes()+b"\n# alteration\n")
            with patch.object(r,"VENDOR",vendor),self.assertRaisesRegex(ValueError,"Pinned review source"):
                r.review(PACKET)
