#!/usr/bin/env python3
"""Run the fixed PhiScientist CPU experiment. No training input picker or network."""
import argparse
import hashlib
import io
import json
import os
from pathlib import Path
import platform
import subprocess
import sys
import zipfile

ARCHIVE_SHA = "1cd1084941b8d01743b0f3e592ba634e0e6cd1110bbba8f8b958af17f65a1cf9"
INHERITED_SHA = "d865aef59a2c25ccf47a4349e98d5694e9c3664b722aeedaef9c2d2e96ca7d24"
UPSTREAM = "cd5c5f5c406e5788b8ad9fa34ab20aeaab4353bd"
PYTHON = "3.12"
NUMPY = "2.3.5"
CPU_DISPATCH = ("SSSE3 SSE41 POPCNT SSE42 AVX F16C FMA3 AVX2 AVX512F AVX512CD "
                "AVX512_KNL AVX512_KNM AVX512_SKX AVX512_CLX AVX512_CNL AVX512_ICL AVX512_SPR").split()
MATH_PROFILE = {
    "id": "numpy235-openblas-katmai-baseline-v1",
    "kernel": "Katmai",
    "openblas_config_prefix": "OpenBLAS 0.3.30 ",
    "openblas_sha256": "ee2039cf13a45e1e89f04d0cea9585657d93ffaa425594e1935161013fdf4e12",
    "numpy_dispatch": "baseline-only",
    "threads": 1,
}
ROOT = Path(__file__).resolve().parents[2]
ARCHIVE = ROOT / "foundry" / "reference.zip"
MAX_MEM = 768 * 1024 * 1024
CPU_SECONDS = 20
WALL_SECONDS = 25
ENVELOPE = {"cpu_threads": 1, "cpu_seconds": CPU_SECONDS, "wall_seconds": WALL_SECONDS,
            "address_space_bytes": MAX_MEM, "gpu": False, "max_file_bytes": 128 * 1024}
SEED = 4201265
PARTS = ("train", "validation", "holdout")
COUNTS = (1152, 144, 144)
SETTINGS = {"optimizer": "upstream Adam", "selection": "lowest validation loss only", "epochs": 64,
            "batch": 96, "learning_rate": 0.003}
DOMAIN = "scientist"
RECORDS = ["candidate.weights.json", "dataset.json", "training.json",
           "holdout-results.json", "manifest.json", "evaluation.json"]


def sha(data):
    return hashlib.sha256(data).hexdigest()


def encode(value):
    return (json.dumps(value, sort_keys=True, separators=(",", ":"), allow_nan=False, ensure_ascii=True) + "\n").encode()


def put(out, name, value):
    data = encode(value)
    with (out / name).open("xb") as stream:
        stream.write(data)
    return sha(data)


def observed_math_profile(np):
    """Refuse the run if NumPy did not load the specified numerical profile."""
    import ctypes
    from numpy._core import _multiarray_umath as cpu

    if list(cpu.__cpu_baseline__) != ["SSE", "SSE2", "SSE3"] or (
        set(cpu.__cpu_dispatch__) != set(CPU_DISPATCH)
        or not all(cpu.__cpu_features__.get(key) is False for key in CPU_DISPATCH)
    ):
        raise RuntimeError("NumPy CPU dispatch does not match the baseline profile")
    libdir = Path(np.__file__).resolve().parent.parent / "numpy.libs"
    libs = list(libdir.glob("libscipy_openblas64_*.so"))
    if len(libs) != 1 or libs[0].stat().st_size > 64 * 1024 * 1024:
        raise RuntimeError("missing, ambiguous, or oversized OpenBLAS wheel library")
    with libs[0].open("rb") as source:
        if hashlib.file_digest(source, "sha256").hexdigest() != MATH_PROFILE["openblas_sha256"]:
            raise RuntimeError("unexpected OpenBLAS wheel library fingerprint")
    blas = ctypes.CDLL(str(libs[0]))
    get_core = blas.scipy_openblas_get_corename64_
    get_core.restype = ctypes.c_char_p
    get_config = blas.scipy_openblas_get_config64_
    get_config.restype = ctypes.c_char_p
    if (get_core() != MATH_PROFILE["kernel"].encode("ascii")
        or not get_config().startswith(MATH_PROFILE["openblas_config_prefix"].encode("ascii"))
        or blas.scipy_openblas_get_num_threads64_() != MATH_PROFILE["threads"]):
        raise RuntimeError("unexpected effective OpenBLAS kernel, version, or thread count")
    return MATH_PROFILE.copy()


def run_worker(out):
    import resource
    if len(os.sched_getaffinity(0)) != 1 or any(
        resource.getrlimit(kind) != (limit, limit)
        for kind, limit in [(resource.RLIMIT_AS, MAX_MEM), (resource.RLIMIT_CPU, CPU_SECONDS)]
    ):
        raise RuntimeError("hardware admission refused: CPU and memory limits not installed")
    if (sys.version_info.major, sys.version_info.minor) != (3, 12):
        raise RuntimeError(f"reference runner requires Python {PYTHON}")
    if not ARCHIVE.is_file() or ARCHIVE.stat().st_size > 2 * 1024 * 1024:
        raise RuntimeError("unexpected bundled reference size")
    archive = ARCHIVE.read_bytes()
    if sha(archive) != ARCHIVE_SHA:
        raise RuntimeError("bundled original PhiBot fingerprint mismatch")
    # Read the pinned archive in place: no extraction, no inherited checkpoint writes.
    sys.path.insert(0, str(ARCHIVE))
    import numpy as np
    from foundry import canonical
    from phidesigner.network import MLP
    from phidesigner.train import fit
    from specialists.evaluate import ridge
    from specialists.runtime import CHECKPOINT, widths
    from specialists.scientist import DOMAIN as scientist
    from specialists.train import partitions, tensors
    if np.__version__ != NUMPY:
        raise RuntimeError(f"reference runner requires NumPy {NUMPY}")
    profile = observed_math_profile(np)
    with zipfile.ZipFile(io.BytesIO(archive)) as z:
        legacy_root = "runs/foundry-second-wave/scientist/"
        inherited = z.read(legacy_root + "weights.json")
        pinned_model = json.loads(z.read(legacy_root + "manifest.json"))
        original_recipe = json.loads(z.read("specialists/config.json"))
    if sha(inherited) != INHERITED_SHA or pinned_model["checkpoint_sha256"] != INHERITED_SHA:
        raise RuntimeError("inherited checkpoint differs from original pin")
    inherited_weights = json.loads(inherited)
    if inherited_weights["schema"] != CHECKPOINT or inherited_weights["specialist"] != DOMAIN:
        raise RuntimeError("inherited checkpoint schema mismatch")
    original = MLP.load(inherited_weights["layers"], widths(scientist))

    def identity(row):
        return sha(canonical(row)), sha(np.asarray(scientist.encode(row), dtype="<f4").tobytes())
    # Known original recipe is reconstructed for overlap checks, not reused for fitting.
    legacy = partitions(scientist, original_recipe)
    occupied_briefs, occupied_features = set(), set()
    for row in (r for part in legacy.values() for r in part):
        b, f = identity(row)
        occupied_briefs.add(b)
        occupied_features.add(f)
    seed_space = [SEED, *DOMAIN.encode("ascii")]
    rows, hashes, rejected = {}, {}, {}
    for stream_id, (name, count) in enumerate(zip(PARTS, COUNTS, strict=True), start=16):
        rng = np.random.default_rng(np.random.SeedSequence([*seed_space, stream_id]))
        batch, batch_hashes, rejects = [], [], 0
        for _ in range(count * 6):
            row = scientist.validate(scientist.sample(rng))
            b, f = identity(row)
            if b in occupied_briefs or f in occupied_features:
                rejects += 1
                continue
            occupied_briefs.add(b)
            occupied_features.add(f)
            batch.append(row)
            batch_hashes.append({"brief": b, "features": f})
            if len(batch) == count:
                break
        if len(batch) != count:
            raise RuntimeError("split generation exhausted")
        rows[name], hashes[name], rejected[name] = batch, batch_hashes, rejects
    dataset = {
        "schema": "phimada.cognitive-foundry.dataset.v1",
        "id": "phiscientist-procedural-cpu-001",
        "classification": "ORIGINAL_PROCEDURAL_SYNTHETIC",
        "license": "MIT (pinned upstream generator and teacher)",
        "contains_private_content": False,
        "source_repository": "MichaelWave369/phibot",
        "source_commit": UPSTREAM, "source_archive_sha256": ARCHIVE_SHA,
        "generator": "specialists.scientist.DOMAIN.sample, validate, encode, target",
        "seed_components": seed_space, "lineage_policy": "independent RNG streams; row and feature hashes unique across all new partitions and known inherited recipe",
        "known_inherited_rows_checked": sum(map(len, legacy.values())),
        "partitions": {name: {"count": len(rows[name]), "seed_stream": i,
                             "rows_sha256": sha(canonical(rows[name])),
                             "identities_sha256": sha(encode(hashes[name])), "rejected_overlap": rejected[name]}
                       for i, name in enumerate(PARTS, start=16)},
        "limitations": ["No semantic near-duplicate analysis", "All distributions share original domain and teacher",
                        "Checks known reproduced inherited recipe only"],
    }
    dataset_sha = put(out, "dataset.json", dataset)
    # Only these two arrays exist during fitting and checkpoint selection.
    train = tensors(scientist, rows["train"])
    validation = tensors(scientist, rows["validation"])
    rng = np.random.default_rng(np.random.SeedSequence([*seed_space, 96]))
    candidate = MLP.initialize(widths(scientist), rng)
    result = fit(candidate, train, validation, SETTINGS["epochs"], SETTINGS, rng,
                 np.ones(scientist.output_size, dtype=np.float32))
    total = sum(int(p.size) for p in candidate.parameters)
    if list(widths(scientist)) != [5, 48, 48, 3] or total != 2787:
        raise RuntimeError("original architecture check failed")
    candidate_sha = put(out, "candidate.weights.json",
                        {"schema": CHECKPOINT, "specialist": DOMAIN, "layers": candidate.dump()})
    training_sha = put(out, "training.json", {
        "schema": "phimada.cognitive-foundry.specialist-fit.v1",
        "device": "cpu", "candidate_sha256": candidate_sha, "dataset_sha256": dataset_sha,
        "python": platform.python_version(), "numpy": np.__version__,
        "platform": platform.system(), "machine": platform.machine(), "math_profile": profile,
        "fit_settings": SETTINGS, "fit_sets": ["train", "validation"],
        "holdout_labels_created_after_checkpoint": True, **result})
    manifest_sha = put(out, "manifest.json", {
        "schema": "phimada.cognitive-foundry.experiment.v1",
        "id": "phiscientist-cpu-001", "specialist": DOMAIN, "seed": SEED,
        "source_commit": UPSTREAM, "source_archive_sha256": ARCHIVE_SHA,
        "architecture": {"id": "phibot.scientist.mlp.v1", "widths": [5,48,48,3],
                         "parameters": total, "checkpoint_format": CHECKPOINT},
        "hardware_limits": ENVELOPE, "math_profile": profile, "dataset_sha256": dataset_sha,
        "checkpoint_sha256": candidate_sha, "inherited_checkpoint_sha256": INHERITED_SHA,
        "training_sha256": training_sha, "authority": "none",
        "promotion_policy": "all candidates valid; candidate sampling_policy_mae no worse than inherited AND ridge",
        "reproduce_script_sha256": sha(Path(__file__).read_bytes()),
    })
    # Holdout enters only now. Both inherited and candidate are evaluated on
    # exactly the same fresh briefs, with the same original validator/teacher.
    heldout = rows["holdout"]
    hx, hy = tensors(scientist, heldout)
    outputs = {"candidate": candidate.predict(hx), "inherited": original.predict(hx), "ridge": ridge(train, hx)}
    measurements = {key: [] for key in outputs}
    for key, predicted in outputs.items():
        for row, predicted_row, target in zip(heldout, predicted, hy, strict=True):
            decoded = scientist.decode(row, predicted_row)
            try:
                scores = scientist.check(row, decoded)
                valid = True
            except ValueError:
                scores, valid = {}, False
            # Constant artifact fields are declared once in the report below.
            measurements[key].append({"sample_rate_hz": decoded["sample_rate_hz"],
                                      "observations_per_trial": decoded["observations_per_trial"],
                                      "trials": decoded["trials"], "points_total": decoded["points_total"],
                                      "metrics": scores, "valid": valid,
                                      "factor_mae": round(float(np.mean(np.abs(predicted_row - target))), 8)})
    aggregate = {}
    for key, samples in measurements.items():
        good = [r for r in samples if r["valid"]]
        if not good:
            raise RuntimeError("no valid held-out artifacts")
        aggregate[key] = {"valid_fraction": round(len(good) / len(samples), 8),
                          "factor_mae": round(float(np.mean([r["factor_mae"] for r in samples])), 8),
                          **{metric: round(float(np.mean([r["metrics"][metric] for r in good])), 8)
                             for metric in good[0]["metrics"]}}
    columns = ["sample_rate_hz","observations_per_trial","trials","points_total","valid","factor_mae",
               "sampling_policy_mae","sample_rate_at_least_twice_frequency","window_at_least_decay_time"]
    table = {key: [[r.get(column, r["metrics"].get(column)) for column in columns]
                    for r in records] for key, records in measurements.items()}
    raw_eval_sha = put(out, "holdout-results.json", {
        "schema": "phimada.cognitive-foundry.holdout-records.v1",
        "briefs": heldout, "identities": hashes["holdout"],
        "artifact_constants": {"schema": scientist.artifact_schema, "system": "synthetic-damped-signal",
                               "observable": "normalized-amplitude"},
        "columns": columns, "measurements": table})
    primary = scientist.metric
    gates = {"all_domain_valid": all(r["valid_fraction"] == 1 for r in aggregate.values()),
             "no_regression_vs_inherited": aggregate["candidate"][primary] <= aggregate["inherited"][primary],
             "no_regression_vs_ridge": aggregate["candidate"][primary] <= aggregate["ridge"][primary]}
    evaluation = {"schema": "phimada.cognitive-foundry.specialist-evaluation.v1",
                  "outcome": "PASS" if all(gates.values()) else "FAIL", "promotable": all(gates.values()),
                  "promotion_status": "REVIEW_REQUIRED" if all(gates.values()) else "REFUSED",
                  "candidate_sha256": candidate_sha, "inherited_sha256": INHERITED_SHA,
                  "manifest_sha256": manifest_sha, "dataset_sha256": dataset_sha,
                  "raw_holdout_sha256": raw_eval_sha, "primary_metric": primary,
                  "lower_is_better": True, "train_count": len(rows["train"]),
                  "validation_count": len(rows["validation"]), "holdout_count": len(heldout),
                  "selected_epoch": result["selected_epoch"], "comparison": aggregate, "gates": gates,
                  "authority": "none"}
    put(out, "evaluation.json", evaluation)
    sums = "".join(f"{sha((out / name).read_bytes())}  {name}\n" for name in sorted(RECORDS))
    with (out / "SHA256SUMS").open("x", encoding="ascii", newline="\n") as stream:
        stream.write(sums)
    print(encode(evaluation).decode().strip(), flush=True)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--out", required=True, type=Path, help="new directory; existing outputs never replaced")
    parser.add_argument("--worker", action="store_true", help=argparse.SUPPRESS)
    args = parser.parse_args()
    if sys.platform != "linux" or platform.machine() != "x86_64":
        raise SystemExit("Training execution unsupported: Linux x86-64 CPU/RLIMIT/affinity controls required.")
    if args.worker:
        run_worker(args.out)
        return
    import resource
    out = args.out.resolve()
    # Outputs cannot implicate the reference archive or overwrite an earlier run.
    out.mkdir(exist_ok=False)
    env = {k: v for k, v in os.environ.items() if not k.startswith(("OPENBLAS_", "NPY_"))}
    env.update(OPENBLAS_CORETYPE=MATH_PROFILE["kernel"],
               NPY_DISABLE_CPU_FEATURES=",".join(CPU_DISPATCH),
               OPENBLAS_NUM_THREADS="1", OMP_NUM_THREADS="1",
               MKL_NUM_THREADS="1", BLIS_NUM_THREADS="1", NUMEXPR_NUM_THREADS="1",
               PYTHONDONTWRITEBYTECODE="1", PYTHONHASHSEED="0", CUDA_VISIBLE_DEVICES="")
    env.pop("PYTHONPATH", None)
    env.pop("PYTHONHOME", None)

    def limits():
        os.sched_setaffinity(0, {min(os.sched_getaffinity(0))})
        resource.setrlimit(resource.RLIMIT_AS, (MAX_MEM, MAX_MEM))
        resource.setrlimit(resource.RLIMIT_CPU, (CPU_SECONDS, CPU_SECONDS))
        resource.setrlimit(resource.RLIMIT_CORE, (0, 0))
        resource.setrlimit(resource.RLIMIT_FSIZE, (ENVELOPE["max_file_bytes"],) * 2)

    try:
        with (out / "worker.log").open("xb") as log:
            subprocess.run([sys.executable, "-I", "-B", __file__, "--worker", "--out", str(out)],
                           env=env, preexec_fn=limits, timeout=WALL_SECONDS, check=True,
                           stdin=subprocess.DEVNULL, stdout=log, stderr=subprocess.STDOUT)
    except (OSError, subprocess.SubprocessError) as exc:
        put(out, "execution-failure.json", {"schema": "phimada.cognitive-foundry.execution-failure.v1",
            "failure_class": type(exc).__name__, "exit_code": getattr(exc, "returncode", None),
            "promotable": False, "authority": "none"})
        raise SystemExit("Experiment refused/failed. Preserved local worker log and execution-failure.json.") from exc
    print((out / "evaluation.json").read_text(), end="")


if __name__ == "__main__":
    main()
