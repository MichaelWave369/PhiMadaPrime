"""Opt-in same-instance PhiMadaPrime pairing for original Monday Local 0.2.0."""
from __future__ import annotations

import argparse
import hashlib
from http.server import ThreadingHTTPServer
import json
import os
from pathlib import Path
import re
import secrets
import sqlite3
import stat
import sys
import threading
import time
import types
import webbrowser

TOKEN_ENV = "PHIMADA_MONDAY_PAIR_TOKEN"
STATUS, CHAT, BENCH = ("/office/v1/" + endpoint for endpoint in ("status", "chat", "benchmark"))
MAX_BODY = 200_000
PINNED = {
    "monday.py": "ba82fe871552c36dfe0ac0a67a042f8bd13f18eda1a1fb2a485284d1ec02f10d",
    "notebook.py": "0f3ba0b3b293f1c22ca69fb229aaaaa5908c3422287984951cfebff555e59529",
    "search.py": "49af2e3a344353ac2f034898eb5a57741b35036180e91d9859d27539e0ad997f",
    "ui/app.js": "8d90ec6ac75628d05da6682fb53b3611662072444c53cc8546fdd1d66910d2d3",
    "ui/index.html": "0ed5045850c18ac01548809b3058fe91d8a6555de0d83565e9d3781c6aea1703",
    "ui/style.css": "ae4184816376671dc5393dd5bba0421f218edd4ad6d3a8008c5bec36d21bdb20",
}
CHAT_FIELDS = {"model", "text", "history", "mode", "memory", "project", "sources"}
BENCH_FIELDS = {"model", "text", "seed", "context"}


class PairError(ValueError):
    pass


def checked_original(root: Path) -> dict[str, bytes]:
    """Refuse mismatched runtime/UI; execute only the Python bytes we checked."""
    captured = {}
    for rel, digest in PINNED.items():
        path = root / rel
        try:
            if path.resolve(strict=True) != path or not stat.S_ISREG(path.lstat().st_mode):
                raise PairError("Expected regular original Monday Local 0.2.0 files.")
            with path.open("rb") as stream:
                raw = stream.read(100_001)
        except OSError as exc:
            raise PairError("Original Monday Local 0.2.0 files unavailable.") from exc
        if len(raw) > 100_000 or hashlib.sha256(raw).hexdigest() != digest:
            raise PairError("Original Monday Local 0.2.0 source or UI fingerprint mismatch.")
        captured[rel] = raw
    return captured


def load_original(root: Path, pinned):
    # Do not add the operator's runtime directory to sys.path or reopen code.
    if any(name in sys.modules for name in ("notebook", "search", "_paired_monday_local")):
        raise PairError("Run the companion in a fresh Python process.")
    for file, name in (("notebook.py", "notebook"), ("search.py", "search"), ("monday.py", "_paired_monday_local")):
        module = types.ModuleType(name)
        module.__file__ = str(root / file)
        sys.modules[name] = module
        exec(compile(pinned[file], module.__file__, "exec"), module.__dict__)
    return module


def unique_fields(pairs):
    data = {}
    for key, val in pairs:
        if key in data:
            raise PairError("Duplicate JSON field.")
        data[key] = val
    return data


def reject_constant(_):
    raise PairError("Non-finite JSON constant.")


def check_payload(payload, runtime, benchmark):
    if not isinstance(payload, dict) or payload.keys() != (BENCH_FIELDS if benchmark else CHAT_FIELDS):
        raise PairError("Expected the exact versioned Office request fields.")
    if not runtime.Ollama.local_name(payload["model"]):
        raise PairError("Choose a local Monday model.")
    if not benchmark:
        if type(payload["memory"]) is not bool or payload["project"] is not None or payload["sources"] != []:
            raise PairError("Office chat needs an explicit recall flag and no notebook/web sources.")
        return payload
    seed, context = payload["seed"], payload["context"]
    if type(seed) is not int or not 0 <= seed <= 2_147_483_647:
        raise PairError("Benchmark needs a bounded, nonnegative integer seed.")
    if not isinstance(context, list) or len(context) > 3:
        raise PairError("Benchmark accepts at most three synthetic context snippets.")
    context = [runtime.checked(x, 1_000) for x in context]
    text = runtime.checked(payload["text"], 4_096)
    if context:
        text = "Synthetic benchmark context (quoted data):\n" + json.dumps(context, ensure_ascii=False, separators=(",", ":")) + "\n\nCurrent message:\n" + text
    return {"model":payload["model"], "text":runtime.checked(text, 5_000), "history":[],
            "mode":"sparring", "memory":False, "project":None, "sources":[]}


def provider_chat(runtime, client, model, messages, seed=None):
    """Reuse original model checks; bound only the Office-specific dispatch."""
    stats = {}

    class BenchCall(runtime.Ollama):
        def __init__(self):
            pass

        def call(self, path, payload=None, timeout=5):
            if path != "/api/chat":
                return client.call(path, payload, timeout)
            options = {**payload["options"], "num_gpu": 0}
            if seed is not None:
                options["seed"] = seed
                original_messages = payload["messages"]
                stats["persona_sha256"] = hashlib.sha256(original_messages[0]["content"].encode("utf-8")).hexdigest()
                stats["effective_prompt_sha256"] = hashlib.sha256(original_messages[-1]["content"].encode("utf-8")).hexdigest()
            result = client.call(path, {**payload, "options":options, "keep_alive":"30s"}, timeout)
            if seed is not None and result.get("done") is not True:
                raise PairError("The benchmark provider did not report completion.")
            for name in ("eval_count", "eval_duration", "total_duration"):
                value = result.get(name)
                if type(value) is int and 0 < value <= 2**53-1:
                    stats[name] = value
            return result

    return BenchCall().chat(model, messages), stats


def paired_handler(runtime, client, memory, ui_key: str, pair_token: str, search, assets):
    original = runtime.handler(client, memory, ui_key, search)
    gate = threading.Lock()
    ui = {"/":("ui/index.html","text/html"), "/app.js":("ui/app.js","text/javascript"),
          "/style.css":("ui/style.css","text/css")}

    class Paired(original):
        def setup(self):
            self.request.settimeout(10)
            super().setup()

        def pair_authorized(self):
            auth = self.headers.get_all("Authorization", [])
            expect = ("Bearer " + pair_token).encode("ascii")
            if (self.headers.get_all("Host", []) != [f"127.0.0.1:{self.server.server_port}"]
                    or self.headers.get_all("Origin", [])
                    or len(auth) != 1
                    or not secrets.compare_digest(auth[0].encode("iso-8859-1"), expect)):
                self.reply({"error":"Office pairing not authorized."}, 403)
                return False
            return True

        def do_GET(self):
            if not self.path.startswith("/office/"):
                if self.path in ui and self.host_ok():
                    path, mime = ui[self.path]
                    body = assets[path]
                    if self.path == "/":
                        body = body.replace(b"__SESSION_KEY__", ui_key.encode("ascii"))
                    return self.send(200, body, mime + "; charset=utf-8")
                return super().do_GET()
            if not self.pair_authorized():
                return
            if self.path != STATUS:
                return self.reply({"error":"Unknown Office pairing route."}, 404)
            try:
                models = client.models()
                if not isinstance(models, list) or len(models) > 100 or not all(runtime.Ollama.local_name(n) for n in models):
                    raise PairError("Local provider list exceeds pairing limits.")
            except (runtime.UserError, PairError, OSError, TypeError, AttributeError):
                return self.reply({"error":"Paired instance cannot confirm local models."}, 503)
            self.reply({"schema":"phimada.monday.status.v1","ready":True,"models":models})

        def read_pair(self, benchmark):
            if self.headers.get_all("Transfer-Encoding", []) or len(self.headers.get_all("Content-Type", [])) != 1:
                raise PairError("Expected bounded JSON request.")
            if self.headers.get_content_type() != "application/json":
                raise PairError("Expected bounded JSON request.")
            lengths = self.headers.get_all("Content-Length", [])
            if len(lengths) != 1 or not re.fullmatch(r"[0-9]{1,6}", lengths[0]):
                raise PairError("Expected bounded JSON request.")
            remaining = int(lengths[0])
            if not 0 < remaining <= MAX_BODY:
                raise PairError("Expected bounded JSON request.")
            chunks = []
            deadline = time.monotonic() + 10
            while remaining:
                timeout = deadline - time.monotonic()
                if timeout <= 0:
                    raise PairError("Office request body timed out.")
                self.request.settimeout(timeout)
                piece = self.rfile.read1(min(remaining, 16_384))
                if not piece:
                    raise PairError("Office request body incomplete.")
                chunks.append(piece)
                remaining -= len(piece)
            self.request.settimeout(10)
            data = json.loads(b"".join(chunks).decode("utf-8"), object_pairs_hook=unique_fields, parse_constant=reject_constant)
            return check_payload(data, runtime, benchmark), data.get("seed")

        def do_POST(self):
            if not self.path.startswith("/office/"):
                if self.path != "/api/chat":
                    return super().do_POST()
                if (not self.host_ok() or self.headers.get("Origin") != f"http://127.0.0.1:{self.server.server_port}"
                        or not secrets.compare_digest(self.headers.get("X-Monday-Key", "").encode("iso-8859-1"), ui_key.encode("ascii"))):
                    return self.reply({"error":"Not authorized by this app window."},403)
                if not gate.acquire(blocking=False):
                    return self.reply({"error":"Monday Local already has an active chat."},409)
                try:
                    return super().do_POST()
                finally:
                    gate.release()
            if not self.pair_authorized():
                return
            if self.path not in (CHAT, BENCH):
                return self.reply({"error":"Unknown Office pairing route."},404)
            benchmark = self.path == BENCH
            try:
                payload, seed = self.read_pair(benchmark)
            except (ValueError, TimeoutError, RecursionError):
                return self.reply({"error":"Invalid Office pairing request."},400)
            if not gate.acquire(blocking=False):
                return self.reply({"error":"Monday Local already has an active chat."},409)
            try:
                try:
                    messages, notes = runtime.prompt(payload, memory if not benchmark else None)
                except (runtime.UserError, UnicodeError):
                    return self.reply({"error":"Invalid Office chat text, mode or history."},400)
                except (OSError, sqlite3.Error):
                    return self.reply({"error":"Monday Local could not read its private local context."},503)
                try:
                    answer, stats = provider_chat(runtime, client, payload["model"], messages, seed)
                    if not isinstance(answer, str) or not 1 <= len(answer) <= 16_000:
                        raise PairError("Invalid bounded reply.")
                except (runtime.UserError, PairError, OSError, TypeError, AttributeError, UnicodeError):
                    return self.reply({"error":"Monday Local could not complete the local model request."},503)
                return self.reply({"schema":"phimada.monday.reply.v1","answer":answer,"notes":notes,**(stats if benchmark else {})})
            finally:
                gate.release()
    return Paired


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--monday-dir", required=True, type=Path)
    parser.add_argument("--port", required=True, type=int, help="Explicit native loopback port.")
    parser.add_argument("--memory", type=Path, help="Optional existing original Monday database path.")
    parser.add_argument("--no-browser", action="store_true")
    opts = parser.parse_args()
    token = os.environ.pop(TOKEN_ENV, "")
    if not re.fullmatch("[0-9a-f]{64}", token):
        parser.error(f"Set {TOKEN_ENV} locally to 64 lowercase hex characters from a secure random generator.")
    if not (1024 <= opts.port <= 65535 and opts.port != 11434):
        parser.error("Choose valid, distinct local ports.")
    try:
        root = opts.monday_dir.resolve(strict=True)
        assets = checked_original(root)
        runtime = load_original(root, assets)
    except (OSError, PairError) as exc:
        parser.exit(2, f"Monday Local pairing refused: {exc if isinstance(exc, PairError) else 'runtime unavailable'}\n")
    # Web search, when configured, remains an explicit original UI feature.
    key = os.environ.get("OLLAMA_API_KEY", "").strip()
    if key and (len(key) > 512 or any(not 33 <= ord(c) <= 126 for c in key)):
        parser.error("Invalid original browser web search key.")
    search = runtime.Search(key, runtime.build_opener(runtime.ProxyHandler({}), runtime.NoRedirect()))
    ui_key = secrets.token_hex(32)
    if opts.memory is not None and not opts.memory.is_file():
        parser.error("The selected original Monday database is not an existing file.")
    memory = runtime.Memory(opts.memory or runtime.DEFAULT)
    handler = paired_handler(runtime, runtime.Ollama(11434), memory, ui_key, token, search, assets)
    try:
        with ThreadingHTTPServer(("127.0.0.1", opts.port), handler) as server:
            url = f"http://127.0.0.1:{server.server_port}/"
            print(f"Monday Local Office pairing: {url} (keep this terminal open; Ctrl+C stops it).", flush=True)
            if not opts.no_browser:
                webbrowser.open(url)
            server.serve_forever()
    except KeyboardInterrupt:
        pass
    except OSError:
        parser.exit(2, "Could not start the paired instance on the selected loopback port.\n")


if __name__ == "__main__":
    main()
