"""Isolated Round Table evidence: original paired HTTP, synthetic dialogue, actual Foundry.

Run from an isolated test host with port 11434 unused (fail closed otherwise).
Use the exact original Monday 0.2 preservation archive and a packaged, build-pinned
Foundry worker. Never run against an active WaveLab profile or live model.
"""
from contextlib import contextmanager
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import json
import os
from pathlib import Path
import subprocess
import tempfile
import threading

from test_office_pair import MockOllama, OriginalArchiveTests, SpyMemory, TOKEN, server


class FixtureMonday(MockOllama):
    def call(self, path, payload=None, timeout=5):
        response = super().call(path, payload, timeout)
        if path == "/api/chat":
            evidence = payload["messages"][-1]["content"]
            assert "Critique the classroom" in evidence and "low-voltage classroom" in evidence
            response["message"]["content"] = "Synthetic Monday critique: make the signal observable without exposing students to mains voltage."
        return response


class FixtureOri(BaseHTTPRequestHandler):
    def send_data(self, value):
        data = json.dumps(value).encode()
        self.send_response(200)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def do_GET(self):
        if self.path != "/api/tags":
            return self.send_error(404)
        self.server.calls.append(self.path)
        self.send_data({"models": [{"name": "demo:local", "size": 42, "digest": "c" * 64}]})

    def do_POST(self):
        if self.path != "/api/generate":
            return self.send_error(404)
        size = int(self.headers.get("Content-Length", "-1"))
        if not 0 < size <= 24_000:
            return self.send_error(400)
        payload = json.loads(self.rfile.read(size))
        assert payload["model"] == "demo:local"
        assert not payload["stream"] and payload["options"]["num_gpu"] == 0 and "tools" not in payload
        assert "ORI perspective skeptic" in payload["system"]
        assert "Which assumptions should the architect test?" in payload["prompt"]
        assert "low-voltage classroom mockup" in payload["prompt"]
        self.server.calls.append(self.path)
        self.send_data({"model": "demo:local", "done": True, "done_reason": "stop",
                        "response": "Synthetic ORI skepticism: inspect whether the observed change comes from the filter or the meter.",
                        "eval_count": 14})

    def log_message(self, *_):
        pass


@contextmanager
def isolated_ori():
    try:
        listener = ThreadingHTTPServer(("127.0.0.1", 11434), FixtureOri)
    except OSError as error:
        raise SystemExit("Local mock port is not available; no existing services contacted.") from error
    listener.calls = []
    worker = threading.Thread(target=listener.serve_forever, daemon=True)
    worker.start()
    try:
        yield listener
    finally:
        listener.shutdown()
        listener.server_close()
        worker.join()


if __name__ == "__main__":
    if not os.environ.get("MONDAY_LOCAL_TEST_ZIP"):
        raise SystemExit("Set MONDAY_LOCAL_TEST_ZIP to the exact original kit.")
    OriginalArchiveTests.setUpClass()
    try:
        runtime = OriginalArchiveTests.runtime
        fixture = FixtureMonday(runtime)
        memory = SpyMemory()
        with (isolated_ori() as ori,
              server(runtime, fixture, memory, OriginalArchiveTests.assets) as port,
              tempfile.TemporaryDirectory(prefix="phimada-round-fixture-") as directory):
            repo = Path(__file__).resolve().parents[2]
            env = {**os.environ, "PHIMADA_MONDAY_PORT": str(port), "PHIMADA_MONDAY_PAIR_TOKEN": TOKEN,
                   "PHIMA_ROUND_FIXTURE_ROOT": directory}
            subprocess.run(["cargo", "test", "--locked", "--manifest-path", "src-tauri/Cargo.toml",
                            "--no-default-features", "--lib", "round_portable_acceptance_with_adapters",
                            "--", "--ignored", "--nocapture"], env=env, cwd=repo, check=True, timeout=360)
            assert ori.calls == ["/api/tags", "/api/generate", "/api/tags"], ori.calls
            assert fixture.calls.count("/api/chat") == 1 and not memory.calls
            print("Original Monday companion and native ORI adapters used synthetic responses only. No memory read and no repeated provider request.")
    finally:
        OriginalArchiveTests.doClassCleanups()
