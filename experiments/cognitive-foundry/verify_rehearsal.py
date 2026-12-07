#!/usr/bin/env python3
"""Static checks of the retained PhiScientist report; does not execute the runner."""
from hashlib import sha256
import json
import math
from pathlib import Path
import re
import sys

HERE = Path(__file__).resolve().parent
EXPECTED_FILES = {
    "candidate.weights.json", "dataset.json", "evaluation.json",
    "holdout-results.json", "manifest.json", "training.json",
}


def require(condition, message):
    if not condition:
        raise ValueError(message)


def digest(raw):
    return sha256(raw).hexdigest()


def verify(directory):
    hashes = {}
    seen = {}
    for line in (directory / "SHA256SUMS").read_text(encoding="ascii").splitlines():
        match = re.fullmatch(r"([0-9a-f]{64})  ([a-z.-]+)", line)
        require(match is not None, "invalid checksum line")
        value, name = match.groups()
        require(name in EXPECTED_FILES and name not in hashes, "unexpected checksum entry")
        raw = (directory / name).read_bytes()
        require(len(raw) <= 128 * 1024 and digest(raw) == value, f"content drift: {name}")
        hashes[name], seen[name] = value, json.loads(raw)
    require(set(hashes) == EXPECTED_FILES, "incomplete record")
    ev = seen["evaluation.json"]
    dataset = seen["dataset.json"]
    man = seen["manifest.json"]
    fit = seen["training.json"]
    raw = seen["holdout-results.json"]
    inherited = man["inherited_checkpoint_sha256"]
    require(ev["manifest_sha256"] == hashes["manifest.json"] and
            ev["dataset_sha256"] == man["dataset_sha256"] == fit["dataset_sha256"] == hashes["dataset.json"] and
            ev["candidate_sha256"] == man["checkpoint_sha256"] == fit["candidate_sha256"] ==
            hashes["candidate.weights.json"] and man["training_sha256"] == hashes["training.json"] and
            ev["inherited_sha256"] == inherited and ev["raw_holdout_sha256"] == hashes["holdout-results.json"],
            "inconsistent linked receipts")
    require(fit["fit_sets"] == ["train", "validation"] and fit["holdout_labels_created_after_checkpoint"] is True,
            "holdout protocol drift")
    partitions = dataset["partitions"]
    require(set(partitions) == {"train", "validation", "holdout"} and
            len({x["seed_stream"] for x in partitions.values()}) == 3 and
            all(partitions[s]["count"] == ev[s+"_count"] for s in partitions),
            "split accounting drift")
    require(len(raw["briefs"]) == len(raw["identities"]) == ev["holdout_count"] and
            len({x["brief"] for x in raw["identities"]}) == ev["holdout_count"] and
            len({x["features"] for x in raw["identities"]}) == ev["holdout_count"],
            "held-out identity collision")
    columns = raw["columns"]
    metrics = ["factor_mae", "sampling_policy_mae", "sample_rate_at_least_twice_frequency",
               "window_at_least_decay_time"]
    counts = {}
    for candidate, records in raw["measurements"].items():
        require(len(records) == ev["holdout_count"] and all(len(r) == len(columns) for r in records),
                "evaluation row count or width mismatch")
        decoded = [dict(zip(columns, row, strict=True)) for row in records]
        valid = [row for row in decoded if row["valid"] is True]
        counts[candidate] = len(valid)
        require(bool(valid), "empty valid rows")
        for key in metrics:
            rows = decoded if key == "factor_mae" else valid
            mean = math.fsum(row[key] for row in rows) / len(rows)
            require(math.isclose(mean, ev["comparison"][candidate][key], rel_tol=0, abs_tol=1e-8),
                    f"aggregate differs: {candidate}/{key}")
        require(math.isclose(len(valid) / len(decoded), ev["comparison"][candidate]["valid_fraction"],
                             rel_tol=0, abs_tol=1e-8), "validity aggregate drift")
    require(set(counts) == set(ev["comparison"]) == {"candidate", "inherited", "ridge"},
            "missing comparable baseline")
    gates = {"all_domain_valid": all(n == ev["holdout_count"] for n in counts.values()),
             **{f"no_regression_vs_{k}": ev["comparison"]["candidate"][ev["primary_metric"]] <=
                ev["comparison"][k][ev["primary_metric"]] for k in ("inherited", "ridge")}}
    require(ev["gates"] == gates and ev["promotable"] is all(gates.values()) and
            ev["outcome"] == ("PASS" if all(gates.values()) else "FAIL") and
            ev["promotion_status"] == ("REVIEW_REQUIRED" if all(gates.values()) else "REFUSED") and
            ev["authority"] == man["authority"] == "none", "review or gate drift")
    print("Static evidence links, held-out aggregates and advisory-only gates verified.")


if __name__ == "__main__":
    try:
        verify(Path(sys.argv[1]).resolve() if len(sys.argv) > 1 else HERE / "evidence")
    except (ValueError, OSError, KeyError, TypeError, ZeroDivisionError) as exc:
        raise SystemExit(f"Retained evidence rejected: {exc}") from exc
