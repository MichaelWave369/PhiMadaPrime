"""Consume one approved portable PDFPhi request in a trusted Linux lab.

The request carries no trust. Pass its SHA-256 only after separately establishing
owner approval. This CLI is a manual file handoff, not a network listener.
"""
import argparse
import json
import os
from pathlib import Path
import re
import subprocess
import time

from pdfphi_mission import BASE, CANDIDATE, PLAN, PLAN_SHA, digest, encode, inspect, pack, read_small, require, run

SCHEMA = "phimada.office.pdfphi-request.v1"
SESSION = "pdfphi-p01-office-handoff"
FIELDS = {"authority", "base", "candidate", "expires", "id", "issued", "planSha", "repository", "schema"}


def resolve_request(path, approved_sha, now=None):
    now = int(time.time()) if now is None else now
    raw = read_small(path, 2048)
    require(re.fullmatch(r"[a-f0-9]{64}", approved_sha) and digest(raw) == approved_sha,
            "Request bytes differ from the separately approved SHA-256.")
    req = json.loads(raw)
    require(isinstance(req, dict) and set(req) == FIELDS and encode(req) == raw,
            "Unknown fields or noncanonical request.")
    require(req["schema"] == SCHEMA and req["authority"] == "none" and
            req["repository"] == PLAN["repository"] and req["base"] == BASE and
            req["candidate"] == CANDIDATE and req["planSha"] == PLAN_SHA and
            isinstance(req["id"], str) and re.fullmatch(
                r"[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}", req["id"]),
            "Request does not bind the exact PDFPhi pilot.")
    require(type(req["issued"]) is int and type(req["expires"]) is int and
            req["issued"] <= now < req["expires"] and req["expires"] - req["issued"] == 900,
            "Expired, future-dated, or overlong request.")
    return {"sha256": approved_sha, "expires": req["expires"]}


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    sub = cli.add_subparsers(dest="action", required=True)
    for name in ("inspect", "pack"):
        sub.add_parser(name).add_argument("--trusted-parent", type=Path, required=True)
    launch = sub.add_parser("consume")
    for flag in ("trusted-parent", "request", "repo", "deps", "node", "chromium"):
        launch.add_argument("--" + flag, type=Path, required=True)
    launch.add_argument("--approved-request-sha", required=True)
    args = cli.parse_args()
    try:
        parent = Path(os.path.abspath(args.trusted_parent))
        require(parent.is_dir() and parent.resolve(strict=True) == parent,
                "Use an existing canonical, trusted private parent.")
        root = parent / SESSION
        if args.action == "consume":
            request = resolve_request(args.request, args.approved_request_sha)
            result = run(args.repo.resolve(strict=True), root, args.deps.resolve(strict=True),
                         args.node.resolve(strict=True), args.chromium.resolve(strict=True),
                         PLAN_SHA, request=request)
        else:
            result = inspect(root) if args.action == "inspect" else pack(root)
    except (OSError, ValueError, subprocess.SubprocessError) as error:
        cli.exit(1, f"HELD: {error}\n")
    print(encode(result).decode(), end="")
    if result.get("status") == "HELD" or result.get("body", {}).get("status") == "FAILED":
        raise SystemExit(1)


if __name__ == "__main__":
    main()
