"""Compare fresh, locally reproduced PhiScientist evidence to the retained run."""
import hashlib
import json
import math
from pathlib import Path
import sys

HERE = Path(__file__).resolve().parent
REFERENCE = HERE / "evidence"
PROFILE = {
    "id": "numpy235-openblas-katmai-baseline-v1", "kernel": "Katmai",
    "openblas_config_prefix": "OpenBLAS 0.3.30 ",
    "openblas_sha256": "ee2039cf13a45e1e89f04d0cea9585657d93ffaa425594e1935161013fdf4e12",
    "numpy_dispatch": "baseline-only", "threads": 1,
}
FILES = {
    "candidate.weights.json", "dataset.json", "training.json",
    "holdout-results.json", "manifest.json", "evaluation.json",
}


def require(ok, label):
    if not ok:
        raise ValueError(label)


def digest(raw):
    return hashlib.sha256(raw).hexdigest()


def read(root, *, live=False):
    index = {}
    for line in (root / "SHA256SUMS").read_text(encoding="ascii").splitlines():
        sha, name = line.split("  ", 1)
        require(name in FILES and name not in index and len(sha) == 64, "Unknown or duplicate evidence locator")
        raw = (root / name).read_bytes()
        require(len(raw) <= 128 * 1024 and digest(raw) == sha, "Oversize or changed evidence bytes")
        index[name] = (sha, json.loads(raw))
    require(set(index) == FILES, "Evidence missing")
    sha_m, m = index["manifest.json"]
    _, result = index["evaluation.json"]
    require(m["authority"] == result["authority"] == "none", "Unexpected authority")
    require(result["manifest_sha256"] == sha_m, "Evaluation not linked to manifest")
    require(result["candidate_sha256"] == m["checkpoint_sha256"] == index["candidate.weights.json"][0], "Checkpoint binding")
    require(result["inherited_sha256"] == m["inherited_checkpoint_sha256"], "Baseline binding")
    require(result["dataset_sha256"] == m["dataset_sha256"] == index["dataset.json"][0], "Dataset binding")
    require(result["raw_holdout_sha256"] == index["holdout-results.json"][0], "Holdout binding")
    require(m["training_sha256"] == index["training.json"][0], "Training binding")
    if live:
        require(m["reproduce_script_sha256"] == digest((HERE / "reproduce.py").read_bytes()),
                "Replay does not bind the current runner")
        require(m["math_profile"] == index["training.json"][1]["math_profile"] == PROFILE,
                "Unrecognized numerical profile")
    return result, m, index["dataset.json"][1], index["training.json"][1]


if __name__ == "__main__":
    try:
        actual, manifest, ds, fit = read(Path(sys.argv[1]), live=True)
        pinned, old, reference_ds, reference_fit = read(REFERENCE)
        require(ds == reference_ds, "Changed split or overlap result")
        for key in ("source_commit", "source_archive_sha256", "inherited_checkpoint_sha256",
                    "architecture", "hardware_limits", "seed"):
            require(manifest[key] == old[key], f"Changed recipe: {key}")
        for key in ("fit_settings", "fit_sets", "holdout_labels_created_after_checkpoint", "device", "python", "numpy"):
            require(fit[key] == reference_fit[key], f"Changed training setting: {key}")
        for key in ("primary_metric", "holdout_count", "gates", "outcome", "promotable"):
            require(actual[key] == pinned[key], f"Changed evidence: {key}")
        for role in ("candidate", "inherited", "ridge"):
            for metric in ("valid_fraction", "sampling_policy_mae"):
                x, y = actual["comparison"][role][metric], pinned["comparison"][role][metric]
                require(math.isfinite(x) and math.isfinite(y) and abs(x - y) <= 0.00001,
                        f"Metric beyond absolute 1e-5 tolerance: {role}/{metric}")
        print("Replay matches the fixed math profile, splits, limits, holdout gates and benchmark tolerance; no model was promoted.")
    except (ValueError, OSError, KeyError, IndexError, TypeError) as e:
        raise SystemExit(f"Reproduction refused: {e}") from e
