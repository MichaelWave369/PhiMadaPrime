"""Fixed WaveLab P02 worker, started only by the native Office or qualification harness.

No listener, no install, no command input, no GitHub write. The Windows process
owns approval; this same-user Linux process does not confer authority.
"""
import hashlib
import json
import os
from pathlib import Path
import re
import socket
import stat
import subprocess
import sys
import tempfile

BASE = "093f14d89f3811ffad66fb1fbf54e821134917e4"
TIP = "57b433fb7369a4416b1c634f7a1e45afda6a85fd"
LOCK = "7c1dbd3f8b1fd1aaf03abaeb67b820c471eb66f43bc8f229816c6891094a37f7"
MODULES = {"pdfphi_mission.py", "pdfphi_handoff.py", "pdfphi_p02_plan.py"}
MAX_WIRE = 49152
MAX_PACKET = 1750000
SESSION = "pdfphi-p02-durable-handoff"
SAFE_HOME = "/home/"
FIXED = {
    "node": ("candidate-ubuntu-profile-v1/node", "33a44002e9325102d5c6b62ded489d780fa5de598991538bc3c83187718ce48f"),
    "chromium": ("tools/chrome-headless-shell-linux64/chrome-headless-shell", "e11fc9ce65c96313476f7ee9844b6fb6a9220fb048693cfe9eee00acf4170a9f"),
    "poppler": ("candidate-ubuntu-profile-v1/usr/bin/pdftotext", "46e5639c4096edd4bb06963cc7219401f9b91e0390fe40b3ba1482d1b5386c63"),
    "bwrap": ("isolation-preflight-v1/usr/bin/bwrap", "e318903862396f96de3df57264e0158682b952fd3fb53ac23d876413e7b30f71"),
}


def digest(data):
    return hashlib.sha256(data).hexdigest()


def exact(cond, explanation):
    if not cond:
        raise ValueError(explanation)


def bounded(path, cap):
    with path.open("rb") as f:
        data = f.read(cap + 1)
    exact(0 < len(data) <= cap, "Unexpected evidence size.")
    return data


def fingerprint(path):
    with path.open("rb") as f:
        return hashlib.file_digest(f, "sha256").hexdigest()


def owned(path, directory=False):
    meta = path.lstat()
    exact(path.resolve(strict=True) == path and meta.st_uid == os.geteuid() and
          not (meta.st_mode & 0o022) and
          (stat.S_ISDIR(meta.st_mode) if directory else stat.S_ISREG(meta.st_mode)),
          "Unsafe file or directory in the local profile.")
    return path


def save(path, data):
    with path.open("xb") as f:
        f.write(data)
        f.flush()
        os.fsync(f.fileno())
    fd = os.open(path.parent, os.O_RDONLY | os.O_DIRECTORY)
    try:
        os.fsync(fd)
    finally:
        os.close(fd)


def bind(flag, src, dst):
    return [flag, str(src), dst]


def argv(base, job, net, mode, approved, modules):
    source = owned(base / "pdfphi-p02-staging-v1/source", True)
    poppler = owned(base / "candidate-ubuntu-profile-v1", True)
    chrome = owned(base / "tools/chrome-headless-shell-linux64", True)
    libraries = owned(base / "ubuntu-libs", True)
    b = base / FIXED["bwrap"][0]
    for sub, expected in FIXED.values():
        exact(fingerprint(owned(base / sub)) == expected, "A pinned runtime binary changed.")
    exact(fingerprint(owned(source / "package-lock.json")) == LOCK and
          owned(source / ".git", True).is_dir() and
          owned(source / "node_modules", True).is_dir(), "Pinned dependency staging is incomplete.")
    args = [str(b), "--unshare-all", "--die-with-parent", "--cap-drop", "ALL",
            "--clearenv", "--setenv", "PATH", "/usr/bin:/bin", "--setenv", "LANG", "C.UTF-8",
            "--setenv", "HOME", "/tmp", "--ro-bind", "/usr", "/usr",
            "--symlink", "usr/lib", "/lib", "--symlink", "usr/lib64", "/lib64",
            "--symlink", "usr/bin", "/bin", "--proc", "/proc", "--dev", "/dev",
            "--tmpfs", "/tmp", "--dir", "/etc", "--dir", "/tools", "--dir", "/tools/node"]
    for path in ("/etc/fonts", "/etc/ld.so.cache"):
        if Path(path).exists():
            args += bind("--ro-bind", path, path)
    for src, dst in ((source, "/source"), (poppler, "/tools/poppler"), (chrome, "/tools/chromium"),
                     (libraries, "/tools/chromium-libs"), (base / FIXED["node"][0], "/tools/node/node"),
                     (modules, "/support"), (job / "worker.py", "/worker.py")):
        args += bind("--ro-bind", src, dst)
    args += bind("--bind", job, "/job")
    return args + ["--chdir", "/job", "--", "/usr/bin/python3", "-I", "-S", "-B", "/worker.py",
                   "inside-" + mode, net, approved]


def sandbox_check(host_net):
    exact(os.readlink("/proc/self/ns/net") != host_net and
          {name for _, name in socket.if_nameindex()} == {"lo"} and
          all(not Path(p).exists() for p in ("/mnt/c", "/init", "/home", "/run/WSL")),
          "Required WSL filesystem or network isolation was not observed.")
    with socket.socket() as listener:
        listener.bind(("127.0.0.1", 0))
        listener.listen(1)
        with socket.create_connection(listener.getsockname(), timeout=2) as peer:
            conn, _ = listener.accept()
            with conn:
                peer.sendall(b"P02")
                exact(conn.recv(3) == b"P02", "Private loopback did not work.")


def inner(mode, host_net, approved):
    sandbox_check(host_net)
    sys.path.insert(0, "/support")
    from pdfphi_handoff import resolve_request
    from pdfphi_mission import encode, pack, run, scope
    from pdfphi_p02_plan import PLAN

    source = Path("/source")
    if mode == "probe":
        scope(source, plan=PLAN)
        print("P02_ISOLATED_READY")
        return
    request = resolve_request(Path("/job/request.json"), approved, plan=PLAN, schema="phimada.office.pdfphi-wsl-request.v1")
    work = Path("/job") / SESSION
    run(source, work, source / "node_modules", Path("/tools/node/node"),
        Path("/tools/chromium/chrome-headless-shell"), digest(encode(PLAN)),
        request=request, plan=PLAN, wsl_sandbox=True)
    out = encode(pack(work, plan=PLAN))
    exact(len(out) <= MAX_PACKET, "Terminal packet too large.")
    sys.stdout.buffer.write(out)


def read_wire(mode, approved, expected):
    exact(re.fullmatch(r"[a-f0-9]{64}", expected) is not None, "Missing exact native envelope pin.")
    raw = sys.stdin.buffer.read(MAX_WIRE + 1)
    exact(len(raw) <= MAX_WIRE and digest(raw) == expected, "Native envelope differs.")
    wire = json.loads(raw)
    exact(set(wire) == {"request", "modules", "outer"} and set(wire["modules"]) == MODULES and
          isinstance(wire["outer"], str) and all(isinstance(v, str) for v in wire["modules"].values()) and
          isinstance(wire["request"], str), "Unknown envelope fields.")
    req = wire["request"].encode()
    if mode == "probe":
        exact(req == b"" and approved == "-", "Probe may not contain a request.")
    else:
        exact(len(req) <= 2048 and digest(req) == approved, "Exact request pin required.")
    return wire, req


def outer(mode, approved, expected):
    exact(mode in {"once", "probe"} and sys.platform == "linux" and os.geteuid() != 0,
          "Unexpected worker mode or OS identity.")
    wire, req = read_wire(mode, approved, expected)
    home = Path.home()
    exact(str(home).startswith(SAFE_HOME) and home.resolve() == home, "Unexpected local profile.")
    choices = [p for p in home.glob(".phimada-p02-qualification-*")
               if re.fullmatch(r"[.]phimada-p02-qualification-[a-f0-9]{32}", p.name) and
               (p / "pdfphi-p02-staging-v1/stage.json").is_file()]
    exact(len(choices) == 1, "The fixed local PDFPhi profile is missing or ambiguous.")
    base = owned(choices[0], True)
    case = base / "p02-wsl-live-run-v1"
    # Probe is inert and uses a separate ephemeral job directory. The fixed
    # production-candidate claim is never reused or removed, even after failure.
    with tempfile.TemporaryDirectory(prefix="p02-probe-", dir=base) as scratch:
        if mode == "probe":
            job = Path(scratch)
        else:
            exact(re.fullmatch(r"[a-f0-9]{64}", approved) is not None, "Missing approved request.")
            case.mkdir(mode=0o700)
            job = case
            save(job / "request.json", req)
        modules = job / "support"
        modules.mkdir(mode=0o700)
        for name, source in wire["modules"].items():
            save(modules / name, source.encode())
        save(job / "worker.py", wire["outer"].encode())
        cmd = argv(base, job, os.readlink("/proc/self/ns/net"), mode, approved, modules)
        # No host network, credentials, real documents, or repository writes.
        # Inherit only stdout; native reader independently bounds it.
        r = subprocess.run(cmd, stdin=subprocess.DEVNULL, timeout=400, check=False)
        exact(r.returncode == 0, "The isolated P02 process held or failed before a terminal packet.")


if __name__ == "__main__":
    try:
        mode, first, second = sys.argv[1:]
        if mode in {"inside-once", "inside-probe"}:
            inner(mode.removeprefix("inside-"), first, second)
        else:
            outer(mode, first, second)
    except (OSError, ValueError, TypeError, KeyError, subprocess.SubprocessError) as e:
        sys.exit("HELD: " + type(e).__name__ + ": " + str(e)[:600])
