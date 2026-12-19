"""One pinned PDFPhi mission executor. Trusted Linux lab only, never a publisher."""
import argparse
import base64
import hashlib
import json
import os
from pathlib import Path, PurePosixPath
import re
import selectors
import shutil
import signal
import subprocess
import time

BASE = "093f14d89f3811ffad66fb1fbf54e821134917e4"
CANDIDATE = "c259efe7544da38dfaad5426a8b470750764d5e8"
TREE = "c732f3a77a26f50ca2c47c3375c6a4e6ed3bc6b3"
TARGET = "tests/document-import.browser.ts"
COMMANDS = (
    ("core", ("--experimental-strip-types", "--test", "tests/core.test.ts"), 25),
    ("types", ("node_modules/typescript/bin/tsc", "--noEmit"), 45),
    ("build", ("node_modules/vite/bin/vite.js", "build"), 60),
    ("browser", ("node_modules/@playwright/test/cli.js", "test"), 240),
)
MAX_LOG = 256 * 1024
PLAN = {
    "schema": "phimada.office.pdfphi-executor.v1",
    "repository": "MichaelWave369/PDFPhi",
    "base": BASE, "candidate": CANDIDATE, "tree": TREE, "path": TARGET,
    "steps": COMMANDS, "one_new_reservation": True,
    "repo_writes": False, "publication": False, "authority_after_run": "none",
}
ENV = {"PATH": "/usr/bin:/bin", "LANG": "C.UTF-8", "CI": "1",
       "GIT_CONFIG_GLOBAL": "/dev/null", "GIT_CONFIG_NOSYSTEM": "1",
       "GIT_OPTIONAL_LOCKS": "0"}


def encode(value):
    return (json.dumps(value, sort_keys=True, separators=(",", ":")) + "\n").encode()


def digest(value):
    return hashlib.sha256(value).hexdigest()


PLAN_SHA = digest(encode(PLAN))


def require(condition, reason):
    if not condition:
        raise ValueError(reason)


def write_new(path, content):
    # Only the freshly reserved owner writes files. Readers refuse incomplete content.
    with path.open("xb") as stream:
        stream.write(content)
        stream.flush()
        os.fsync(stream.fileno())


def read_small(path, limit):
    require(path.is_file() and not path.is_symlink(), "Expected a regular evidence file.")
    with path.open("rb") as stream:
        data = stream.read(limit + 1)
    require(len(data) <= limit, "Evidence exceeded its bound.")
    return data


def git(repo, *args):
    return subprocess.check_output(
        ("/usr/bin/git", "--no-replace-objects", "-C", str(repo), *args),
        env=ENV, stderr=subprocess.DEVNULL, timeout=10,
    )


def safe_path(name):
    parts = PurePosixPath(name).parts
    return bool(parts) and "/".join(parts) == name and all(
        part not in (".", "..", ".git") and re.fullmatch(r"[A-Za-z0-9_.-]+", part)
        for part in parts
    )


def inventory(repo, revision):
    entries = {}
    for line in git(repo, "ls-tree", "-rz", revision).split(b"\0"):
        if not line:
            continue
        header, name = line.decode("ascii").split("\t")
        mode, kind, oid = header.split()
        require(kind == "blob" and mode in ("100644", "100755") and safe_path(name),
                "Unexpected source entry.")
        require(name not in entries, "Duplicate source path.")
        entries[name] = (mode, oid)
    require(0 < len(entries) <= 128, "Source tree exceeded file budget.")
    return entries


def scope(repo, *, plan=PLAN):
    candidate, base = plan["candidate"], plan["base"]
    parents = git(repo, "rev-list", "--parents", "-n", "1", candidate).decode().split()
    tree = git(repo, "rev-parse", candidate + "^{tree}").strip().decode()
    require(parents == [candidate, base] and tree == plan["tree"], "Candidate source identity mismatch.")
    before, after = inventory(repo, base), inventory(repo, candidate)
    changed = {p for p in before.keys() | after.keys() if before.get(p) != after.get(p)}
    require(changed == {TARGET} and before[TARGET][0] == after[TARGET][0],
            "Change outside the exact test-only scope.")
    return before, after


def blob(data):
    return hashlib.sha1(b"blob " + str(len(data)).encode() + b"\0" + data).hexdigest()


def materialize(repo, work, before, after):
    total = 0
    for name, (mode, oid) in before.items():
        data = git(repo, "cat-file", "blob", oid)
        total += len(data)
        require(total <= 4 * 1024 * 1024 and blob(data) == oid, "Source bytes refused.")
        target = work / name
        target.parent.mkdir(exist_ok=True, parents=True)
        write_new(target, data)
        target.chmod(0o700 if mode == "100755" else 0o600)
    data = git(repo, "cat-file", "blob", after[TARGET][1])
    require(len(data) < 128 * 1024 and blob(data) == after[TARGET][1], "Candidate bytes refused.")
    (work / TARGET).write_bytes(data)
    assert_snapshot(work, after)


def assert_snapshot(work, expected):
    for name, (_, oid) in expected.items():
        require(blob(read_small(work / name, 4 * 1024 * 1024)) == oid,
                "A pinned file changed during testing.")


def tested_step(exe, args, cwd, env, deadline):
    start = time.monotonic()
    with subprocess.Popen(
        (str(exe), *args), cwd=cwd, env=env, stdin=subprocess.DEVNULL,
        stdout=subprocess.PIPE, stderr=subprocess.STDOUT, start_new_session=True,
    ) as child, selectors.DefaultSelector() as selector:
        selector.register(child.stdout, selectors.EVENT_READ)
        log = bytearray()
        stop = None
        try:
            while True:
                remaining = deadline - (time.monotonic() - start)
                if remaining <= 0:
                    stop = "DEADLINE"
                    break
                if not selector.select(remaining):
                    continue
                block = os.read(child.stdout.fileno(), 8192)
                if not block:
                    break
                if len(log) + len(block) > MAX_LOG:
                    stop = "OUTPUT_LIMIT"
                    break
                log.extend(block)
            if stop is None:
                try:
                    child.wait(timeout=max(.01, deadline - (time.monotonic() - start)))
                except subprocess.TimeoutExpired:
                    stop = "DEADLINE"
        except KeyboardInterrupt:
            stop = "CANCELLED"
        finally:
            if stop:
                try:
                    os.killpg(child.pid, signal.SIGKILL)
                except ProcessLookupError:
                    pass
                child.wait(timeout=5)
        return bytes(log), {
            "exit": child.returncode, "stop": stop,
            "duration_ms": round(1000 * (time.monotonic() - start))
        }


def inspect(root, *, plan=PLAN):
    try:
        require(root.is_dir() and not root.is_symlink(), "Invalid reservation root.")
        receipt = json.loads(read_small(root / "receipt.json", 64 * 1024))
        total = receipt["body"]
        require(digest(encode(total)) == receipt["sha256"], "Receipt digest differs.")
        require(total["status"] in ("FAILED", "REVIEW_READY") and total["authority"] == "none",
                "Invalid terminal disposition.")
        raw = read_small(root / "reservation.json", 4096)
        res = json.loads(raw)
        require(total["reservationSha"] == digest(raw) and res["planSha"] == digest(encode(plan)),
                "Unexpected reservation identity.")
        if "patch_sha256" in plan:
            require(res.get("candidate") == plan["candidate"] and
                    re.fullmatch(r"[a-f0-9]{64}", res.get("requestSha", "")) and
                    total["patchSha"] == plan["patch_sha256"],
                    "Return does not bind the exact request and patch.")
        require(digest(read_small(root / "candidate.patch", 128 * 1024)) == total["patchSha"],
                "Patch evidence differs.")
        accepted = total["steps"]
        require(0 < len(accepted) <= len(COMMANDS), "Unexpected step count.")
        for step, (name, _, _) in zip(accepted, COMMANDS):
            require(step["name"] == name and
                    step["logSha"] == digest(read_small(root / (name + ".log"), MAX_LOG)),
                    "Unexpected step or log digest.")
        if total["status"] == "REVIEW_READY":
            require(len(accepted) == len(COMMANDS) and
                    all(s["exit"] == 0 and s["stop"] is None for s in accepted),
                    "Result contradicts execution evidence.")
        return receipt
    except (OSError, ValueError, KeyError, TypeError):
        return {"status": "HELD", "authority": "none", "reason": "Incomplete or inconsistent evidence. No retry."}


def pack(root, *, plan=PLAN):
    receipt = inspect(root, plan=plan)
    require("body" in receipt, "Only a verified terminal receipt can be packed.")
    fields = {
        "reservation": ("reservation.json", 4096),
        "receipt": ("receipt.json", 64 * 1024),
        "patch": ("candidate.patch", 128 * 1024),
    }
    files = {key: base64.b64encode(read_small(root / name, limit)).decode("ascii")
             for key, (name, limit) in fields.items()}
    files["logs"] = {
        item["name"]: base64.b64encode(read_small(root / (item["name"] + ".log"), MAX_LOG)).decode("ascii")
        for item in receipt["body"]["steps"]
    }
    return {"schema": "phimada.office.pdfphi-return.v1", "files": files}


def run(repo, root, deps, node, chromium, approval, request=None, *, plan=PLAN, wsl_sandbox=False):
    candidate, base = plan["candidate"], plan["base"]
    plan_sha = digest(encode(plan))
    prefix = "pdfphi-p02-" if "patch_sha256" in plan else "pdfphi-p01-"
    require(approval == plan_sha, "Exact plan digest required.")
    require(prefix == "pdfphi-p01-" or request is not None, "P02 requires a separate approved request.")
    require(os.name == "posix" and root.parent.resolve(strict=True) == root.parent and
            re.fullmatch(prefix + r"[a-z0-9-]{1,48}", root.name), "Invalid trusted scratch target.")
    require(deps.is_dir() and all(p.is_file() and os.access(p, os.X_OK) for p in (node, chromium)),
            "Existing compatible tools required.")
    # This fixed variant is used only by the mounted, offline P02 worker.
    # Never accept a renderer-supplied tool path or environment override.
    fixed_tools = "/tools/poppler/usr/bin:" if wsl_sandbox else ""
    if wsl_sandbox:
        require("patch_sha256" in plan and repo == Path("/source") and deps == repo / "node_modules"
                and node == Path("/tools/node/node")
                and chromium == Path("/tools/chromium/chrome-headless-shell")
                and root.parent == Path("/job"), "Unexpected mounted WSL worker layout.")
    require(shutil.which("pdftotext", path=fixed_tools + ENV["PATH"]), "Poppler unavailable.")
    before, after = scope(repo, plan=plan)
    patch = git(repo, "diff", "--no-ext-diff", "--no-textconv", base, candidate, "--", TARGET)
    require(0 < len(patch) <= 128 * 1024, "Unexpected patch bytes.")
    require("patch_sha256" not in plan or digest(patch) == plan["patch_sha256"],
            "Fixed P02 patch digest mismatch.")
    require(blob(read_small(deps.parent / "package-lock.json", 256 * 1024)) ==
            before["package-lock.json"][1], "Dependency workspace lockfile differs.")
    if request:
        require(int(time.time()) < request["expires"], "Request expired during preflight.")
    root.mkdir(mode=0o700)  # Existing directory refuses before test execution.
    work = root / "snapshot"
    work.mkdir()
    home = root / "home"
    home.mkdir()
    record = {"planSha": plan_sha, "candidate": candidate,
              "node": str(node), "chromium": str(chromium)}
    if request:
        record["requestSha"] = request["sha256"]
    reservation = encode(record)
    write_new(root / "reservation.json", reservation)
    write_new(root / "candidate.patch", patch)
    materialize(repo, work, before, after)
    if wsl_sandbox:
        # Vite may create a temporary config bundle in node_modules. Only the
        # per-run copy is writable; the admitted input stays mounted read-only.
        shutil.copytree(deps, work / "node_modules", symlinks=True)
    else:
        (work / "node_modules").symlink_to(deps, target_is_directory=True)
    env = {**ENV, "HOME": str(home), "CHROMIUM": str(chromium),
           "XDG_CACHE_HOME": str(home), "TMPDIR": str(home),
           "PATH": str(node.parent) + ":" + fixed_tools + ENV["PATH"]}
    if wsl_sandbox:
        env["LD_LIBRARY_PATH"] = "/tools/poppler/usr/lib/x86_64-linux-gnu:/tools/chromium-libs/usr/lib/x86_64-linux-gnu"
    steps = []
    status = "REVIEW_READY"
    for name, args, deadline in COMMANDS:
        log, step = tested_step(node, args, work, env, deadline)
        write_new(root / (name + ".log"), log)
        steps.append({"name": name, "logSha": digest(log), **step})
        if step["exit"] != 0 or step["stop"] is not None:
            status = "FAILED"
            break
    assert_snapshot(work, after)
    body = {"status": status, "authority": "none", "reservationSha": digest(reservation),
            "patchSha": digest(patch), "steps": steps}
    write_new(root / "receipt.json", encode({"body": body, "sha256": digest(encode(body))}))
    return inspect(root, plan=plan)


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    commands = cli.add_subparsers(dest="action", required=True)
    commands.add_parser("plan")
    commands.add_parser("inspect").add_argument("root", type=Path)
    commands.add_parser("pack").add_argument("root", type=Path)
    action = commands.add_parser("run")
    for name in ("repo", "root", "deps", "node", "chromium"):
        action.add_argument("--" + name, type=Path, required=True)
    action.add_argument("--approve", required=True)
    args = cli.parse_args()
    try:
        if args.action == "plan":
            result = {"plan": PLAN, "sha256": PLAN_SHA}
        elif args.action == "inspect":
            result = inspect(args.root)
        elif args.action == "pack":
            result = pack(args.root)
        else:
            result = run(args.repo.resolve(strict=True), Path(os.path.abspath(args.root)),
                         args.deps.resolve(strict=True), args.node.resolve(strict=True),
                         args.chromium.resolve(strict=True), args.approve)
    except (OSError, ValueError, subprocess.SubprocessError) as error:
        cli.exit(1, f"HELD: {error}\n")
    print(encode(result).decode(), end="")
    if result.get("status") == "HELD" or result.get("body", {}).get("status") == "FAILED":
        raise SystemExit(1)


if __name__ == "__main__":
    main()
