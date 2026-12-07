"""Prepare an advisory Round Table reply offline. Requires no account, API or model."""
import argparse
import hashlib
import json
import os
from pathlib import Path
import re


def unique(items):
    result = {}
    for key, value in items:
        if key in result:
            raise ValueError("Duplicate JSON keys are not allowed.")
        result[key] = value
    return result


def read(path, limit):
    with path.open("rb") as stream:
        raw = stream.read(limit + 1)
    if not raw or len(raw) > limit:
        raise ValueError("Empty or oversized input.")
    return raw


def decode(raw):
    return json.loads(raw, object_pairs_hook=unique,
                      parse_constant=lambda _value: (_ for _ in ()).throw(ValueError("Nonstandard JSON.")))


def fingerprint(raw):
    return hashlib.sha256(raw).hexdigest()


def vibe_projection(source):
    raw = read(source, 128 * 1024)
    record = decode(raw)
    if not isinstance(record, dict) or (record.get("schema_version"), record.get("report_type")) != ("v1", "merge_verify"):
        raise ValueError("A pinned Vibe v1 merge_verify report is required.")
    merged, outcome = record.get("merge_status"), record.get("intent_outcome")
    verification = record.get("verification")
    passed = verification.get("passed") if isinstance(verification, dict) else None
    valid = ((merged, outcome) == ("merged", "merged_verified") and passed is True
             or (merged, outcome) == ("merged", "merged_verification_failed") and passed is False
             or (merged, outcome) in [("conflict", "structural_conflict"), ("error", "error")] and verification is None)
    if not valid:
        raise ValueError("Inconsistent Vibe merge/verification fields.")
    return {"kind": "vibe_merge_report", "label": "Vibe v1 report projection (not rerun)",
            "sha256": fingerprint(raw), "vibe": {"schema_version": "v1", "report_type": "merge_verify",
            "merge_status": merged, "intent_outcome": outcome, "verification_passed": passed}}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("request", type=Path)
    parser.add_argument("request_sha256", help="Expected SHA-256 received independently of the request")
    parser.add_argument("response_text", type=Path, help="Local UTF-8 draft (max 4000 bytes)")
    parser.add_argument("output", type=Path)
    parser.add_argument("--author", required=True, help="Self-reported, not authenticated")
    parser.add_argument("--vibe-report", type=Path, help="Optional selected original v1 merge_verify report")
    args = parser.parse_args()
    try:
        raw = read(args.request, 32 * 1024)
        pin = fingerprint(raw)
        if pin != args.request_sha256:
            raise ValueError("Request did not match the independently supplied SHA-256.")
        req = decode(raw)
        session = req.get("sessionId") if isinstance(req, dict) else None
        if (not isinstance(session, str) or not re.fullmatch(r"[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}", session)
                or req.get("schema") != "phimada.round.request.v1" or req.get("authority") != "NONE"):
            raise ValueError("Invalid Round Table v1 request.")
        text = read(args.response_text, 4000).decode("utf-8")
        if not text.strip() or "\0" in text or not args.author.strip() or "\0" in args.author or len(args.author.encode()) > 100:
            raise ValueError("Invalid attribution or response.")
        reply = {"schema": "phimada.round.reply.v1", "sessionId": session, "requestSha256": pin,
                 "author": args.author, "text": text, "authority": "NONE",
                 "evidence": [vibe_projection(args.vibe_report)] if args.vibe_report else []}
        encoded = json.dumps(reply, ensure_ascii=False, separators=(",", ":")).encode()
        if len(encoded) > 32 * 1024:
            raise ValueError("Reply exceeds the package limit.")
        with args.output.open("xb") as stream:
            stream.write(encoded)
            stream.flush()
            os.fsync(stream.fileno())
        print(fingerprint(encoded))
    except (OSError, UnicodeError, ValueError, AttributeError) as error:
        raise SystemExit(f"Reply refused: {error}") from error


if __name__ == "__main__":
    main()
