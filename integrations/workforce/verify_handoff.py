"""Offline second implementation of the PhiMadaPrime workforce v1 handoff checks.

Only the selected packet's bytes are read. Expected SHA-256 values must come
from outside the packet. No network, checkout, shell, rendering or execution.
"""

import argparse
import hashlib
import json
import os
from pathlib import Path
import re
import stat
import sys
import unicodedata

SCHEMA = "phimada.workforce.handoff.v1"
MANIFEST_SCHEMA = "phimada.workforce.manifest.v1"
MAX_PACKET = 64 * 1024
SHA256 = re.compile(r"[0-9a-f]{64}\Z")
SHA1 = re.compile(r"[0-9a-f]{40}\Z")
REPO = re.compile(r"[A-Za-z0-9_.-]{1,100}/[A-Za-z0-9_.-]{1,100}\Z")
DOC = re.compile(r"docs/[a-z][a-z0-9-]{0,63}\.md\Z")
OPERATIONS = ["materialize_markdown", "verify_markdown", "prepare_local_handoff"]
PROHIBITIONS = ["repository_write", "merge", "deploy", "destructive", "credentials", "shell", "external_network"]
GATES = ["exact_manifest", "isolated_path", "utf8_lf", "exact_artifact", "authority_none"]
ROLES = ["human_architect", "local_markdown_worker", "static_verifier", "independent_reviewer"]
RECEIPT_CHECKS = GATES[1:]
DOS_NAMES = {"con", "prn", "aux", "nul"} | {f"{prefix}{i}" for prefix in ("com", "lpt") for i in range(1, 10)}
PACKET_KEYS = {"schema", "mission_id", "manifest_sha256", "manifest", "artifact", "receipt", "ledger_head", "authority"}
MANIFEST_KEYS = {
    "schema", "repo", "source_sha", "path", "objective", "title", "body", "max_bytes",
    "max_ms", "max_workers", "network", "operations", "prohibitions", "gates", "expires_at", "roles",
}
ARTIFACT_KEYS = {"path", "text", "sha256"}
RECEIPT_KEYS = {"verifier", "artifact_sha256", "manifest_sha256", "checks"}


class Refusal(ValueError):
    """Invalid or out-of-scope certificate."""


def require(condition, reason):
    if not condition:
        raise Refusal(reason)


def exact(value, expected, label):
    require(type(value) is dict and value.keys() == expected, f"Unexpected {label} fields.")


def digest(data):
    return hashlib.sha256(data).hexdigest()


def matched(value, pattern):
    return type(value) is str and pattern.fullmatch(value) is not None


def bounded_text(value, size):
    return (type(value) is str and bool(value.strip()) and value.strip() == value and len(value.encode("utf-8")) <= size
            and all(unicodedata.category(char) != "Cc" or char == "\n" for char in value))


def exact_integer(value, low, high):
    return type(value) is int and low <= value <= high


def canonical(value):
    return json.dumps(value, separators=(",", ":"), sort_keys=True,
                      ensure_ascii=False, allow_nan=False).encode("utf-8")


def unique(items):
    obj = {}
    for key, value in items:
        require(key not in obj, "Duplicate JSON fields.")
        obj[key] = value
    return obj


def invalid_constant(_):
    raise Refusal("Nonstandard JSON number.")


def decode(raw):
    try:
        return json.loads(raw.decode("utf-8", "strict"), object_pairs_hook=unique,
                          parse_constant=invalid_constant)
    except Refusal:
        raise
    except (UnicodeError, ValueError, RecursionError) as exc:
        raise Refusal("Payload is not bounded, strict UTF-8 JSON.") from exc


def read_regular(path):
    """Reject links, pipes, nonregular input and an unbounded read."""
    before = path.lstat()
    require(stat.S_ISREG(before.st_mode) and not getattr(before, "st_file_attributes", 0) & 0x400,
            "Only an ordinary, non-redirected file is accepted.")
    flags = os.O_RDONLY | getattr(os, "O_BINARY", 0) | getattr(os, "O_NOFOLLOW", 0) | getattr(os, "O_NONBLOCK", 0)
    with os.fdopen(os.open(path, flags), "rb") as fp:
        opened = os.fstat(fp.fileno())
        require(stat.S_ISREG(opened.st_mode) and (opened.st_dev, opened.st_ino) == (before.st_dev, before.st_ino),
                "Input file changed before reading.")
        require(0 < opened.st_size <= MAX_PACKET, "Empty or oversized packet.")
        data = fp.read(MAX_PACKET + 1)
        after = os.fstat(fp.fileno())
        require(0 < len(data) <= MAX_PACKET and len(data) == opened.st_size == after.st_size
                and opened.st_mtime_ns == after.st_mtime_ns, "Input size or modification state changed.")
        return data


def check_scope(m):
    exact(m, MANIFEST_KEYS, "manifest")
    require(m["schema"] == MANIFEST_SCHEMA, "Unsupported manifest version.")
    require(matched(m["repo"], REPO) and all(piece not in (".", "..") for piece in m["repo"].split("/"))
            and matched(m["source_sha"], SHA1)
            and m["source_sha"] != "0" * 40, "Repository identity or source pin invalid.")
    require(matched(m["path"], DOC) and m["path"][5:-3] not in DOS_NAMES, "Only one direct lowercase docs Markdown path is allowed.")
    require(bounded_text(m["objective"], 600) and bounded_text(m["title"], 100)
            and bounded_text(m["body"], 3700) and "\n" not in m["title"] and "\n" not in m["objective"], "Invalid Markdown proposal fields.")
    for piece in (m["objective"], m["title"], m["body"]):
        require(not any(c in piece for c in "`<>[]")
                and not re.search(r"https?:", piece, re.IGNORECASE)
                and not any(line.startswith("    ") or line.lstrip(" ").startswith("~~~") for line in piece.split("\n")),
                "Pilot Markdown must not contain code, links, images, or HTML.")
    require(exact_integer(m["max_bytes"], 4096, 4096) and exact_integer(m["max_ms"], 5000, 5000)
            and exact_integer(m["max_workers"], 1, 1)
            and exact_integer(m["expires_at"], 1, 2**64 - 1), "Invalid or expanded worker budget.")
    require(m["network"] == "DENY" and m["operations"] == OPERATIONS
            and m["prohibitions"] == PROHIBITIONS and m["gates"] == GATES and m["roles"] == ROLES,
            "Capability vocabulary changed or includes an expanded operation.")

def verify_packet(raw, expected_sha256, expected_manifest_sha256):
    require(type(raw) is bytes and 0 < len(raw) <= MAX_PACKET, "Empty or oversized packet.")
    require(matched(expected_sha256, SHA256) and matched(expected_manifest_sha256, SHA256),
            "Two separately supplied lowercase SHA-256 values are required.")
    require(digest(raw) == expected_sha256, "Packet does not match external SHA-256.")
    packet = decode(raw)
    exact(packet, PACKET_KEYS, "handoff")
    require(packet["schema"] == SCHEMA and packet["authority"] == "NONE", "Unsupported schema or nonzero authority.")
    require(matched(packet["mission_id"], SHA256) and matched(packet["ledger_head"], SHA256)
            and packet["ledger_head"] != "0" * 64, "Invalid mission or ledger reference.")
    m = packet["manifest"]
    check_scope(m)
    actual_manifest = digest(canonical(m))
    require(packet["manifest_sha256"] == expected_manifest_sha256 == actual_manifest == packet["mission_id"], "Manifest digest or external binding does not match.")
    a = packet["artifact"]
    exact(a, ARTIFACT_KEYS, "artifact")
    expected = "# " + m["title"] + "\n\n" + m["body"] + "\n"
    expected_bytes = expected.encode("utf-8")
    require(a["path"] == m["path"] and a["text"] == expected and len(expected_bytes) <= m["max_bytes"],
            "Artifact changed or exceeds the exact reviewed Markdown scope.")
    require(a["sha256"] == digest(expected_bytes), "Artifact fingerprint does not match.")
    receipt = packet["receipt"]
    exact(receipt, RECEIPT_KEYS, "static receipt")
    require(receipt["verifier"] == "workforce-static-v1" and receipt["artifact_sha256"] == a["sha256"]
            and receipt["manifest_sha256"] == actual_manifest and receipt["checks"] == RECEIPT_CHECKS,
            "Static receipt bindings or verification gates do not match.")
    return {"result": "MATCHED_OFFLINE", "packet_sha256": expected_sha256, "manifest_sha256": actual_manifest,
            "artifact_sha256": a["sha256"], "ledger_head_reference_only": packet["ledger_head"], "authority": "NONE",
            "verified": ["external packet SHA-256", "canonical manifest identity", "exact bounded Markdown",
                         "static receipt binding"],
            "not_verified": ["repository or commit existence", "historical chain, authorization or reviewer identity",
                             "approval, runtime isolation or PR publication"]}


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("packet", type=Path)
    cli.add_argument("--packet-sha256", required=True, help="Expected digest received separately")
    cli.add_argument("--manifest-sha256", required=True, help="Exact reviewed manifest digest, independent of this packet")
    args = cli.parse_args()
    try:
        result = verify_packet(read_regular(args.packet), args.packet_sha256, args.manifest_sha256)
    except (Refusal, OSError, UnicodeError, RecursionError) as err:
        print(f"Refused: {err if isinstance(err, Refusal) else 'Input could not be safely read or encoded.'}", file=sys.stderr)
        return 1
    print(json.dumps(result, sort_keys=True))
    return 0


if __name__ == "__main__":
    sys.exit(main())
