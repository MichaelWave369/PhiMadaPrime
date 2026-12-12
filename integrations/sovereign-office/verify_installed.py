"""Optional independent verification of the *installed* #94 specialist worker.

Requires an explicit local install directory. No activation, credentials, GUI
automation, external services or user examples. The worker uses its own temp
directory. All output is evidence for review and cannot award a field gate.
"""
import argparse
import hashlib
import json
import os
from pathlib import Path
import stat
import subprocess
import sys
import time

HERE = Path(__file__).resolve().parent
HEAD = "041093c979141c7d85b70e4c20ad8e7590ad9fce"
APP = "fb4b5dda49b6256500f4e81b0c9e19034732dd186e865aa4a7838935ff790655"
WORKER = "77f334640c128a1fb8fc3d5a30d1d9122f67f8632e605f595f54fb092cb94009"
NATIVE = "702cb2e1b65b89dc899e632cee0ff1f8da86ba48e31236222540a8563b3dad6b"
MANIFESTS = "6e0850bb244f3a6bc8ce2122da915366e61839304d7b854dcf2ad7668957a0b2"
UPSTREAM = "cd5c5f5c406e5788b8ad9fa34ab20aeaab4353bd"


def require(ok, message):
    if not ok:
        raise ValueError(message)


def check_file(path, expected):
    for part in (path, *path.parents):
        meta = part.lstat()
        require(not stat.S_ISLNK(meta.st_mode) and
                not getattr(meta, "st_file_attributes", 0) & stat.FILE_ATTRIBUTE_REPARSE_POINT,
                "Refusing a redirected path")
    meta = path.stat()
    require(stat.S_ISREG(meta.st_mode) and 0 < meta.st_size <= 64 * 1024**2, "Invalid file")
    with path.open("rb") as stream:
        require(hashlib.file_digest(stream, "sha256").hexdigest() == expected, "Unexpected file hash")


def digest(value):
    raw = json.dumps(value, allow_nan=False, ensure_ascii=True, sort_keys=True, separators=(",", ":"))
    return hashlib.sha256(raw.encode("ascii")).hexdigest()


def fixtures(call, expected, native):
    def read(request):
        rc, raw, _ = call(request)
        require(rc == 0 and 0 < len(raw) <= 1_000_000, "Worker failed or exceeded budget")
        value = json.loads(raw)
        require(value["authority"] == "none" and value["backend"] == "rust-cpu"
                and value["native_sha256"] == native and value["source_sha"] == UPSTREAM,
                "Worker identity or authority mismatch")
        return value

    catalog = read({"operation": "catalog"})
    models = catalog["models"]
    require(len(models) == 9 == len(expected) and {m["id"]: m["manifest"] for m in models} == expected,
            "Expected the nine original specialist manifests")
    rows = []
    for m in models:
        start = time.monotonic()
        result = read({"operation": "infer", "specialist": m["id"], "brief": m["example"]})
        p = result["proposal"]
        require(result["schema"] == "phimada.foundry.review.v1" and result["structurally_valid"] is True
                and result["dispatch_authority"] is False and result["merge_authority"] is False
                and p["authority"] == "none" and p["state"] == "PROPOSED", "Unexpected proposal scope")
        require(result["brief"] == m["example"] and digest(result["brief"]) == p["input_sha256"]
                and digest(p["artifact"]) == p["artifact_sha256"]
                and p["artifact"]["schema"] == m["manifest"]["artifact_schema"]
                and p["model_version"] == m["manifest"]["version"]
                and p["checkpoint_sha256"] == m["manifest"]["checkpoint_sha256"],
                "Fixture or checkpoint mismatch")
        rows.append({"specialist": m["id"], "artifact_sha256": p["artifact_sha256"],
                     "checkpoint_sha256": p["checkpoint_sha256"],
                     "wall_ms": round(1000*(time.monotonic()-start))})
    rc, out, err = call({"operation": "execute"})
    require(rc == 2 and not out and err.strip() == b"Unsupported operation",
            "Expected a specific refusal, not an arbitrary worker error")
    return rows


def verify(folder):
    require(sys.platform == "win32", "Installed verification requires Windows")
    import ctypes
    require(folder.is_absolute() and len(folder.drive) == 2 and ".." not in folder.parts
            and ctypes.windll.kernel32.GetDriveTypeW(folder.anchor) == 3, "Use a local fixed drive")
    manifest = HERE / "foundry-expected-manifests.json"
    check_file(manifest, MANIFESTS)
    app, worker = folder / "PhiMadaPrime.exe", folder / "foundry-worker.exe"
    check_file(app, APP)
    env = {k: os.environ[k] for k in ("SystemRoot", "WINDIR", "TEMP", "TMP") if k in os.environ}

    def run(request):
        check_file(worker, WORKER)
        proc = subprocess.run([str(worker)], cwd=folder, shell=False, env=env,
                              input=json.dumps(request).encode(), capture_output=True, timeout=45)
        return proc.returncode, proc.stdout, proc.stderr

    rows = fixtures(run, json.loads(manifest.read_bytes()), NATIVE)
    check_file(app, APP)
    check_file(worker, WORKER)
    return {"schema": "phimada.wavelab.installed-fixtures.v1", "head": HEAD, "app_sha256": APP,
            "worker_sha256": WORKER, "evaluator_sha256": NATIVE, "fixtures": rows,
            "unsupported_operation_refused": True, "field_accepted": False, "authority": "none"}


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--installed", type=Path, required=True)
    parser.add_argument("--report", type=Path, required=True)
    args = parser.parse_args()
    try:
        require(not args.report.exists(), "Choose an unused report filename")
        report = verify(args.installed)
        with args.report.open("x", encoding="utf-8") as f:
            json.dump(report, f, indent=2)
        print("Nine fixture receipts recorded. Human review remains required.")
    except (ValueError, OSError, KeyError, TypeError, subprocess.SubprocessError) as exc:
        print("Verification stopped.", str(exc) if type(exc) is ValueError else type(exc).__name__, file=sys.stderr)
        sys.exit(1)
