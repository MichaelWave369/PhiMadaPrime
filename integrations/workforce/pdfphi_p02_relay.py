"""One approved PDFPhi P02 in and one review packet out, over a private file slot.

Run once from a trusted Linux operator context. There is no listener, discovery,
credential, scheduler, GitHub writer or approval obtained from the mailbox.
"""
import argparse
import base64
import hashlib
import json
import os
from pathlib import Path
import re
import stat
import subprocess

from pdfphi_handoff import resolve_request
from pdfphi_mailbox import MAX_PACKET, directory, regular, write_once
from pdfphi_mission import digest, encode, pack, require, run
from pdfphi_p02_plan import PLAN, SCHEMA, SESSION

PLAN_SHA = digest(encode(PLAN))
APPROVAL = "accepted-request.json"
CLAIM = "relay-claim.json"
TOOL_PINS = {
    "node": "564f3d4289b0ce68b048c6ec3555e7b37154ff4419409c7f1319ab211609d9cd",
    "chromium": "e11fc9ce65c96313476f7ee9844b6fb6a9220fb048693cfe9eee00acf4170a9f",
    "pdftotext": "7fe3559cac3ba61dd93650a1ba90499b9fc488184ef8d0f2f1305ddf52c0378b",
}


def private(path):
    path = directory(path)
    info = path.stat()
    require(info.st_uid == os.geteuid() and stat.S_IMODE(info.st_mode) == 0o700,
            "Relay directories must be operator-owned and mode 0700.")
    return path


def folders(mailbox, trusted):
    mailbox, trusted = private(mailbox), private(trusted)
    require(mailbox.name == "pdfphi-mailbox-v3", "Use only the fixed P02 v3 mailbox.")
    require(mailbox != trusted and mailbox not in trusted.parents and trusted not in mailbox.parents,
            "Transport and runner reservation must be separate directories.")
    return mailbox, trusted


def exact_request(mailbox, approved):
    require(re.fullmatch(r"[a-f0-9]{64}", approved), "Separate exact request approval required.")
    raw = regular(mailbox / "request.json", 2048)
    require(digest(raw) == approved, "The mailbox request differs from the approved digest.")
    return raw


def absent(path):
    return not os.path.lexists(path)


def claim(trusted, approved):
    # Fail closed after any apparent launch, even if no reservation was reached.
    # Create the final no-overwrite name atomically; fsync in write_once below
    # would be idempotent, which is appropriate for delivery but not admission.
    with (trusted / CLAIM).open("xb") as f:
        f.write(encode({"requestSha": approved, "planSha": PLAN_SHA}))
        f.flush()
        os.fsync(f.fileno())
    fd = os.open(trusted, os.O_RDONLY | os.O_DIRECTORY)
    try:
        os.fsync(fd)
    finally:
        os.close(fd)


def pinned_tool(path, expected):
    path = path.resolve(strict=True)
    require(path.is_file() and os.access(path, os.X_OK), "A pinned executable is unavailable.")
    with path.open("rb") as stream:
        actual = hashlib.file_digest(stream, "sha256").hexdigest()
    require(actual == expected, "Runner tool identity differs from the qualified P02 pin.")
    return path


def recover(mailbox, trusted, approved):
    mailbox, trusted = folders(mailbox, trusted)
    raw_request = exact_request(mailbox, approved)
    require(regular(trusted / APPROVAL, 2048) == raw_request and
            regular(trusted / CLAIM, 4096) == encode({"requestSha": approved, "planSha": PLAN_SHA}),
            "The local claim and mailbox request do not match.")
    root = directory(trusted / SESSION)
    reservation = json.loads(regular(root / "reservation.json", 4096))
    require(reservation.get("requestSha") == approved, "Result belongs to another request.")
    packet = pack(root, plan=PLAN)
    status = json.loads(base64.b64decode(packet["files"]["receipt"]))["body"]["status"]
    raw = encode(packet)
    require(len(raw) <= MAX_PACKET, "Return exceeds the Office packet limit.")
    require(exact_request(mailbox, approved) == raw_request, "The mailbox request changed.")
    write_once(mailbox, "return.json", raw)
    return {"authority": "none", "requestSha": approved,
            "packetSha": digest(raw), "status": "RETURN_PLACED", "runStatus": status}


def once(mailbox, trusted, approved, repo, node, chromium):
    mailbox, trusted = folders(mailbox, trusted)
    original = exact_request(mailbox, approved)
    request = resolve_request(mailbox / "request.json", approved, plan=PLAN, schema=SCHEMA)
    require(all(absent(p) for p in (mailbox / "return.json", trusted / CLAIM,
                                    trusted / APPROVAL, trusted / SESSION)),
            "The slot is occupied or already used. Recovery never runs a test.")
    repo = directory(repo)
    require(all(repo != side and side not in repo.parents and repo not in side.parents
                for side in (mailbox, trusted)), "Use an independent pinned source checkout.")
    deps = directory(repo / "node_modules")
    node = pinned_tool(node, TOOL_PINS["node"])
    chromium = pinned_tool(chromium, TOOL_PINS["chromium"])
    pinned_tool(Path("/usr/bin/pdftotext"), TOOL_PINS["pdftotext"])

    claim(trusted, approved)
    write_once(trusted, APPROVAL, original)
    require(exact_request(mailbox, approved) == original, "The mailbox request changed.")
    run(repo, trusted / SESSION, deps, node, chromium, PLAN_SHA, request=request, plan=PLAN)
    return recover(mailbox, trusted, approved)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    sub = parser.add_subparsers(dest="action", required=True)
    for action in ("once", "recover"):
        cmd = sub.add_parser(action)
        cmd.add_argument("--mailbox", type=Path, required=True)
        cmd.add_argument("--trusted-parent", type=Path, required=True)
        cmd.add_argument("--approved-request-sha", required=True)
        if action == "once":
            for flag in ("repo", "node", "chromium"):
                cmd.add_argument("--" + flag, type=Path, required=True)
    args = parser.parse_args()
    try:
        positional = args.mailbox, args.trusted_parent, args.approved_request_sha
        result = (once(*positional, args.repo, args.node, args.chromium)
                  if args.action == "once" else recover(*positional))
    except (OSError, ValueError, KeyError, TypeError, subprocess.SubprocessError) as error:
        parser.exit(1, f"HELD: {error}\n")
    print(encode(result).decode(), end="")
    if result["runStatus"] != "REVIEW_READY":
        raise SystemExit(1)


if __name__ == "__main__":
    main()
