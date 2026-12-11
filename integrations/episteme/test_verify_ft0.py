import json
import unittest
from pathlib import Path
from verify_ft0 import expected, verify

class TestFirstTheoremOracle(unittest.TestCase):
    def test_committed_golden(self):
        verify(Path(__file__).with_name("ft0-golden.json").read_bytes())

    def test_mutations_fail_closed(self):
        for key,value in (("mapping_sha256","0"*64),("statement","changed"),
                          ("formal_proof","PROVEN"),("authority","dispatch"),("extra",False)):
            r=expected()
            r[key]=value
            with self.subTest(key=key),self.assertRaises(ValueError):
                verify(json.dumps(r).encode())

    def test_duplicate_key_and_size_refused(self):
        for raw in [b'{"authority":"dispatch","authority":"none"}',b" "*4097]:
            with self.assertRaises(ValueError):
                verify(raw)

    def test_numeric_substitution_refused(self):
        r=expected()
        r["cases"][0]["states"]=1728.0
        with self.assertRaises(ValueError):
            verify(json.dumps(r).encode())
