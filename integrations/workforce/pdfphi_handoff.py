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

from pdfphi_mission import PLAN, digest, encode, inspect, pack, read_small, require, run
from pdfphi_p02_plan import PLAN as P02_PLAN, SCHEMA as P02_SCHEMA, SESSION as P02_SESSION

SCHEMA = "phimada.office.pdfphi-request.v1"
SESSION = "pdfphi-p01-office-handoff"
FIELDS = {"authority", "base", "candidate", "expires", "id", "issued", "planSha", "repository", "schema"}


def resolve_request(path, approved_sha, now=None, *, plan=PLAN, schema=SCHEMA):
    now = int(time.time()) if now is None else now
    raw = read_small(path, 2048)
    require(re.fullmatch(r"[a-f0-9]{64}", approved_sha) and digest(raw) == approved_sha,
            "Request bytes differ from the separately approved SHA-256.")
    req = json.loads(raw)
    require(isinstance(req, dict) and set(req) == FIELDS and encode(req) == raw,
            "Unknown fields or noncanonical request.")
    require(req["schema"] == schema and req["authority"] == "none" and
            req["repository"] == plan["repository"] and req["base"] == plan["base"] and
            req["candidate"] == plan["candidate"] and req["planSha"] == digest(encode(plan)) and
            isinstance(req["id"], str) and re.fullmatch(
                r"[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}", req["id"]),
            "Request does not bind the exact PDFPhi pilot.")
    require(type(req["issued"]) is int and type(req["expires"]) is int and
            req["issued"] <= now < req["expires"] and req["expires"] - req["issued"] == 900,
            "Expired, future-dated, or overlong request.")
    return {"sha256": approved_sha, "expires": req["expires"]}


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("--pilot", choices=("p01", "p02"), default="p01")
    sub = cli.add_subparsers(dest="action", required=True)
    sub.add_parser("plan")
    for name in ("inspect", "pack"):
        sub.add_parser(name).add_argument("--trusted-parent", type=Path, required=True)
    launch = sub.add_parser("consume")
    for flag in ("trusted-parent", "request", "repo", "deps", "node", "chromium"):
        launch.add_argument("--" + flag, type=Path, required=True)
    launch.add_argument("--approved-request-sha", required=True)
    args = cli.parse_args()
    plan, schema, session = (P02_PLAN, P02_SCHEMA, P02_SESSION) if args.pilot == "p02" else (PLAN, SCHEMA, SESSION)
    plan_sha = digest(encode(plan))
    if args.action == "plan":
        print(encode({"plan": plan, "sha256": plan_sha}).decode(), end="")
        return
    try:
        parent = Path(os.path.abspath(args.trusted_parent))
        require(parent.is_dir() and parent.resolve(strict=True) == parent,
                "Use an existing canonical, trusted private parent.")
        root = parent / session
        if args.action == "consume":
            request = resolve_request(args.request, args.approved_request_sha, plan=plan, schema=schema)
            result = run(args.repo.resolve(strict=True), root, args.deps.resolve(strict=True),
                         args.node.resolve(strict=True), args.chromium.resolve(strict=True),
                         plan_sha, request=request, plan=plan)
        else:
            result = inspect(root, plan=plan) if args.action == "inspect" else pack(root, plan=plan)
    except (OSError, ValueError, subprocess.SubprocessError) as error:
        cli.exit(1, f"HELD: {error}\n")
    print(encode(result).decode(), end="")
    if result.get("status") == "HELD" or result.get("body", {}).get("status") == "FAILED":
        raise SystemExit(1)


if __name__ == "__main__":
    main()
