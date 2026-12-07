"""Synthetic loopback and original-artifact tests; never run a real model."""
from contextlib import contextmanager
import http.client
from http.server import ThreadingHTTPServer
import json
import os
from pathlib import Path
import tempfile
import threading
import unittest
import zipfile

import office_pair as pair


TOKEN = "a" * 64  # synthetic
KEY = "b" * 64  # synthetic and distinct from the pairing token
MODEL = "demo:local"
CHAT = {"model":MODEL,"text":"sanitized request","history":[],"mode":"sparring",
        "memory":False,"project":None,"sources":[]}
BENCH = {"model":MODEL,"text":"sanitized benchmark","seed":369,"context":["fictional evidence"]}
ARCHIVE_SHA = "7221d308375d659281f90e9c4174256b39a285a93566b505199410d25f6eada0"


class MockOllama:
    def __init__(self, runtime, gate=None):
        self.calls = []
        self.last = None
        self.gate = gate

    def models(self):
        return [MODEL]

    def call(self, path, payload=None, timeout=5):
        self.calls.append(path)
        if path == "/api/tags":
            return {"models":[{"name":MODEL,"size":123}]}
        if path == "/api/show":
            return {"details":{"format":"gguf"},"capabilities":["thinking"]}
        if path == "/api/chat":
            self.last = payload
            if self.gate:
                self.gate[0].set()
                if not self.gate[1].wait(3):
                    raise AssertionError("mock timeout")
            return {"message":{"content":"synthetic answer"},"done":True,
                    "eval_count":4,"eval_duration":1_000_000,"total_duration":0}
        raise AssertionError(path)


class SpyMemory:
    def __init__(self):
        self.calls = []

    def find(self, text, limit):
        self.calls.append((text, limit))
        return [{"title":"invented note title","body":"invented private note"}]


@contextmanager
def server(runtime, provider, memory, assets):
    with ThreadingHTTPServer(("127.0.0.1", 0),
            pair.paired_handler(runtime, provider, memory, KEY, TOKEN, None, assets)) as httpd:
        worker = threading.Thread(target=httpd.serve_forever, daemon=True)
        worker.start()
        try:
            yield httpd.server_port
        finally:
            httpd.shutdown()
            worker.join()


def exchange(port, method, path, body=None, *, bearer=None, origin=None, ui_key=None, raw=None):
    headers = {}
    if bearer is not None:
        headers["Authorization"] = "Bearer " + bearer
    if origin is not None:
        headers["Origin"] = origin
    if ui_key is not None:
        headers["X-Monday-Key"] = ui_key
    if body is not None or raw is not None:
        headers["Content-Type"] = "application/json"
    conn = http.client.HTTPConnection("127.0.0.1", port, timeout=5)
    try:
        conn.request(method, path, body=raw if raw is not None else (json.dumps(body) if body is not None else None), headers=headers)
        response = conn.getresponse()
        content = response.read()
        if response.headers.get_content_type() == "application/json":
            content = json.loads(content)
        return response.status, content, response.headers
    finally:
        conn.close()


class ContractTests(unittest.TestCase):
    def test_portable_parser_and_benchmark_bounds(self):
        class Stub:
            class Ollama:
                @staticmethod
                def local_name(s):
                    return s == MODEL

            @staticmethod
            def checked(s, limit):
                if not isinstance(s, str) or not 1 <= len(s) <= limit:
                    raise ValueError("synthetic invalid text")
                return s
        result = pair.check_payload(BENCH, Stub, True)
        self.assertFalse(result["memory"])
        self.assertEqual([], result["history"])
        self.assertIn("fictional evidence", result["text"])
        for patch in ({"seed":True}, {"seed":-1}, {"text":"a"*4097}, {"context":["a"]*4},
                      {"context":["a"*1001]}, {"memory":True}, {"project":"x"}):
            with self.assertRaises(ValueError):
                pair.check_payload({**BENCH,**patch}, Stub, True)
        with self.assertRaises(ValueError):
            pair.unique_fields([("model",1),("model",2)])


@unittest.skipUnless(os.environ.get("MONDAY_LOCAL_TEST_ZIP"), "original archive not supplied")
class OriginalArchiveTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        # Use only explicitly selected exact preservation kit, never look for a DB.
        archive = Path(os.environ["MONDAY_LOCAL_TEST_ZIP"]).read_bytes()
        import hashlib
        import io
        if hashlib.sha256(archive).hexdigest() != ARCHIVE_SHA:
            raise ValueError("Unexpected Monday Local test archive.")
        cls.temp = tempfile.TemporaryDirectory()
        cls.addClassCleanup(cls.temp.cleanup)
        with zipfile.ZipFile(io.BytesIO(archive)) as bundle:
            bundle.extractall(cls.temp.name)
        cls.root = (Path(cls.temp.name) / "Monday-Local").resolve()
        cls.assets = pair.checked_original(cls.root)
        cls.runtime = pair.load_original(cls.root, cls.assets)

    def test_browser_and_machine_auth_are_separate(self):
        provider = MockOllama(self.runtime)
        with server(self.runtime, provider, SpyMemory(), self.assets) as port:
            origin = f"http://127.0.0.1:{port}"
            code, body, _ = exchange(port, "GET", pair.STATUS)
            self.assertEqual(403, code)
            self.assertNotIn(TOKEN, str(body))
            self.assertEqual(403, exchange(port,"GET",pair.STATUS,bearer=TOKEN,origin=origin)[0])
            self.assertEqual(403, exchange(port,"GET",pair.STATUS,bearer=KEY)[0])
            self.assertEqual(200, exchange(port,"GET",pair.STATUS,bearer=TOKEN)[0])
            self.assertEqual(403, exchange(port,"POST","/api/models",{},bearer=TOKEN,origin=origin)[0])
            self.assertEqual(403, exchange(port,"POST","/api/models",{},ui_key=KEY,origin="null")[0])
            self.assertEqual(200, exchange(port,"POST","/api/models",{},ui_key=KEY,origin=origin)[0])
            code, html, hdr = exchange(port,"GET","/")
            self.assertEqual(200, code)
            self.assertIn(KEY.encode(), html)
            self.assertNotIn(TOKEN.encode(), html)
            self.assertIn("frame-ancestors 'none'", hdr["Content-Security-Policy"])

    def test_chat_recall_and_benchmark_are_isolated(self):
        provider = MockOllama(self.runtime)
        memory = SpyMemory()
        with server(self.runtime, provider, memory, self.assets) as port:
            code, reply, _ = exchange(port,"POST",pair.CHAT,CHAT,bearer=TOKEN)
            self.assertEqual(200, code)
            self.assertEqual({"schema":"phimada.monday.reply.v1","answer":"synthetic answer","notes":[]}, reply)
            self.assertEqual([], memory.calls)
            self.assertIn("skeptical", provider.last["messages"][0]["content"])
            self.assertNotIn("seed", provider.last["options"])
            code, recall, _ = exchange(port,"POST",pair.CHAT,{**CHAT,"memory":True},bearer=TOKEN)
            self.assertEqual(200, code)
            self.assertEqual(["invented note title"], recall["notes"])
            self.assertIn("invented private note",provider.last["messages"][-1]["content"])
            code, bench, _ = exchange(port,"POST",pair.BENCH,BENCH,bearer=TOKEN)
            self.assertEqual(200, code)
            self.assertEqual(4, bench["eval_count"])
            self.assertEqual(1_000_000, bench["eval_duration"])
            self.assertNotIn("total_duration", bench)
            self.assertEqual([], bench["notes"])
            self.assertEqual(1, len(memory.calls))
            self.assertIn("fictional evidence",provider.last["messages"][-1]["content"])
            self.assertNotIn("invented private note",str(provider.last))
            self.assertEqual({"temperature":.75,"num_ctx":4096,"num_predict":700,"num_gpu":0,"seed":369},
                             provider.last["options"])
            self.assertEqual("30s", provider.last["keep_alive"])
            self.assertEqual(False, provider.last["think"])

    def test_denials_and_shared_single_flight(self):
        run = threading.Event(), threading.Event()
        provider = MockOllama(self.runtime, run)
        with server(self.runtime, provider, SpyMemory(), self.assets) as port:
            origin = f"http://127.0.0.1:{port}"
            for change in ({"model":"x:cloud"}, {"project":"x"}, {"sources":["x"]}, {"memory":"true"}):
                self.assertEqual(400,exchange(port,"POST",pair.CHAT,{**CHAT,**change},bearer=TOKEN)[0])
            self.assertEqual(400,exchange(port,"POST",pair.CHAT,bearer=TOKEN,raw=b" "*200001)[0])
            self.assertEqual(404,exchange(port,"POST","/office/v1/remember",{},bearer=TOKEN)[0])
            self.assertEqual(0,len(provider.calls))
            replies = []
            t = threading.Thread(target=lambda: replies.append(exchange(port,"POST",pair.CHAT,CHAT,bearer=TOKEN)[0]))
            t.start()
            try:
                self.assertTrue(run[0].wait(2))
                self.assertEqual(409,exchange(port,"POST","/api/chat",CHAT,ui_key=KEY,origin=origin)[0])
                self.assertEqual(409,exchange(port,"POST",pair.BENCH,BENCH,bearer=TOKEN)[0])
            finally:
                run[1].set()
                t.join()
            self.assertEqual([200], replies)

    def test_changed_source_fails_closed(self):
        with tempfile.TemporaryDirectory() as directory:
            import shutil
            copy = (Path(directory) / "copy").resolve()
            shutil.copytree(self.root,copy)
            with (copy / "monday.py").open("ab") as stream:
                stream.write(b"\n# tampered in test copy\n")
            with self.assertRaises(pair.PairError):
                pair.checked_original(copy)

    def test_locally_edited_identity_remains_effective(self):
        editing = self.root / "identity" / "PERSONALITY.md"
        original = editing.read_bytes()
        try:
            editing.write_bytes(original + b"\nSYNTHETIC_OPERATOR_PERSONA_EDIT\n")
            self.assertEqual(self.assets, pair.checked_original(self.root))
            provider = MockOllama(self.runtime)
            with server(self.runtime, provider, SpyMemory(), self.assets) as port:
                self.assertEqual(200, exchange(port, "POST", pair.CHAT, CHAT, bearer=TOKEN)[0])
                self.assertIn("SYNTHETIC_OPERATOR_PERSONA_EDIT", provider.last["messages"][0]["content"])
        finally:
            editing.write_bytes(original)


if __name__ == "__main__":
    unittest.main()
