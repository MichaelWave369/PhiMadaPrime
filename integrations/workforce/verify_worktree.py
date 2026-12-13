"""Read-only independent First Worktree verifier. Requires an external plan pin.

Use a trusted, quiet local copy. Never imports or executes the submitted code.
A verified failed check is valid evidence and remains a failed check.
"""
import argparse
import hashlib
import json
from pathlib import Path
import re
import stat
import struct
import sys
import zlib

MAX = 65536
NAMES = ("README.md", "Cargo.toml", "pyproject.toml", "package.json",
         "src/main.rs", "src/lib.rs", "src/index.js", "src/main.py")
POLICY = {
    "schema": "phimada.first-worktree.v1", "policy": "one_file_private_copy_no_execution",
    "approval": "operator_checkbox_and_native_confirmation", "outputRoot": "worktrees-v1",
    "maxFiles": 1, "maxFileBytes": MAX, "maxRuns": 32, "budgetMs": 5000,
    "network": False, "credentials": False, "shell": False,
    "checkoutWrite": False, "projectTests": False,
}
CONFIG = (b"[core]\n\trepositoryformatversion = 1\n\tbare = false\n\tfilemode = false\n"
          b"\tautocrlf = false\n[extensions]\n\tobjectformat = sha256\n")


def require(condition):
    if not condition:
        raise ValueError("inconsistent evidence")


def digest(data):
    return hashlib.sha256(data).hexdigest()


def canonical(value):
    return json.dumps(value, separators=(",", ":"), ensure_ascii=False, allow_nan=False).encode()


def regular(path, directory):
    s = path.lstat()
    require(not getattr(s, "st_file_attributes", 0) & 0x400)
    require(stat.S_ISDIR(s.st_mode) if directory else stat.S_ISREG(s.st_mode))


def private_git(name, original, read):
    """Check the actual loose Git objects, index entry, refs and config."""
    def obj(kind, body):
        raw = f"{kind} {len(body)}\0".encode() + body
        key = digest(raw)
        data = read(f"tree/.git/objects/{key[:2]}/{key[2:]}", MAX + 512)
        z = zlib.decompressobj()
        require(z.decompress(data, len(raw)+1) == raw and z.eof and not z.unused_data)
        return bytes.fromhex(key)

    blob = obj("blob", original)
    tree = obj("tree", b"100644 " + name.split("/")[-1].encode() + b"\0" + blob)
    if name.startswith("src/"):
        tree = obj("tree", b"40000 src\0" + tree)
    author = "PhiMadaPrime <snapshot@office.invalid> 946684800 +0000"
    body = (f"tree {tree.hex()}\nauthor {author}\ncommitter {author}\n\n"
            "Private one-file snapshot for review only\n").encode()
    head = obj("commit", body).hex()
    require(read("tree/.git/HEAD") == (head+"\n").encode())
    require(read("tree/.git/config") == CONFIG)
    entry = (bytes(24) + struct.pack(">I", 0o100644) + bytes(12) + blob +
             struct.pack(">H", len(name)) + name.encode() + b"\0")
    index = struct.pack(">4sII", b"DIRC", 2, 1) + entry + bytes(-len(entry) % 8)
    require(read("tree/.git/index") == index + hashlib.sha256(index).digest())
    return head


def checks(plan, data):
    value = data.decode("utf-8")
    require(len(value.split("\n")) <= 4096)
    require(not re.search(r"[\x00-\x08\x0b-\x1f\x7f-\x9f\u061c\u200e\u200f\u2028-\u202e\u2066-\u2069]",
                          value.replace("\r\n", "\n")))
    obj = None
    if plan["file"] == "package.json":
        try:
            def reject(_):
                raise ValueError
            obj = isinstance(json.loads(value, parse_constant=reject), dict)
        except (ValueError, RecursionError):
            obj = False
    return dict(required=plan["required"] in value,
                forbiddenAbsent=plan["forbidden"] not in value if plan["forbidden"] else None,
                jsonObject=obj)


def verify(directory, pin):
    require(re.fullmatch("[0-9a-f]{64}", pin))
    root = Path(directory).absolute()
    require(root.name == pin)
    for parent in [*reversed(root.parents), root]:
        regular(parent, True)
    dirs = {"tree", "tree/.git", "tree/.git/refs", "tree/.git/refs/heads",
            "tree/.git/refs/tags", "tree/.git/objects"}
    files = set()

    def read(name, limit=4096):
        files.add(name)
        p = root
        for part in name.split("/")[:-1]:
            p /= part
            regular(p, True)
            dirs.add(p.relative_to(root).as_posix())
        p = root / name
        regular(p, False)
        with p.open("rb") as stream:
            data = stream.read(limit+1)
        require(len(data) <= limit)
        return data

    raw = read("manifest.json")
    require(digest(raw) == pin)
    m = json.loads(raw)
    require(canonical(m) == raw and m["file"] in NAMES)
    require(canonical({k: m[k] for k in POLICY}) == canonical(POLICY))
    require(set(m) == set(POLICY) | set(
        "checkoutSha desk taskId taskSha repo head snapshotSha file original proposed "
        "required forbidden createdMs expiresMs".split()))
    require(type(m["desk"]) is int and 1 <= m["desk"] <= 12)
    require(re.fullmatch(r"MichaelWave369/[A-Za-z0-9_][A-Za-z0-9_.-]{0,99}", m["repo"]))
    require(re.fullmatch(r"[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}", m["taskId"]))
    require(re.fullmatch(r"[a-f0-9]{40}", m["head"]) and int(m["head"], 16))
    for key in ("checkoutSha", "snapshotSha", "taskSha"):
        require(re.fullmatch("[a-f0-9]{64}", m[key]))
    for term in (m["required"], m["forbidden"]):
        if term:
            require(term.strip() and len(term.encode()) <= 128)
            require(not re.search(r"[\x00-\x1f\x7f-\x9f\u061c\u200e\u200f\u2028-\u202e\u2066-\u2069]", term))
    require(m["required"] and (not m["forbidden"] or m["forbidden"] not in m["required"]))
    old = read("original.txt", MAX)
    new = read("tree/" + m["file"], MAX)
    require(old != new and digest(old) == m["original"] and digest(new) == m["proposed"])
    for data in (old, new):
        require(b"\n" not in data.replace(b"\r\n", b"") if b"\r\n" in old else b"\r" not in data)
    head = private_git(m["file"], old, read)
    receipt = read("receipt.json")
    approved = json.loads(receipt)["approvedMs"]
    require(all(type(t) is int and t >= 0 for t in (approved, m["createdMs"], m["expiresMs"])))
    require(m["createdMs"] <= approved < m["expiresMs"] == m["createdMs"] + 600000)
    before, after = checks(m, old), checks(m, new)
    outcome = ("failed" if False in after.values() else
               "improved" if False in before.values() else "already_passed")
    require(receipt == canonical(dict(manifestSha=pin, approvedMs=approved, gitHead=head,
                                      before=before, after=after, outcome=outcome, authority="none")))
    for d in ["", *sorted(dirs)]:
        regular(root / d, True)
        expected = {name.split("/")[-1] for name in dirs | files if name.rpartition("/")[0] == d}
        for child in (root / d).iterdir():
            expected.remove(child.name)
        require(not expected)
    return dict(evidence="consistent", outcome=outcome, planSha256=pin,
                receiptSha256=digest(receipt), gitHead=head, authority="none")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("directory", type=Path)
    parser.add_argument("--plan", required=True, help="Plan SHA-256 saved separately before approval")
    args = parser.parse_args()
    try:
        print(json.dumps(verify(args.directory, args.plan.lower()), indent=2))
    except (ValueError, KeyError, OSError, TypeError, RecursionError, AttributeError, zlib.error):
        sys.exit("REFUSED. Incomplete, changed or unsupported evidence. Preserve the original.")
