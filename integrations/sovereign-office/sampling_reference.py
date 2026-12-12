"""Independent integer reference for the fixed PhiScientist sampling experiment.

With no options this verifies the data, retrains and prints the expected receipt.
Use --regenerate to compare against the pinned PhiBot generator (NumPy 2.3.5).
Optional --checkpoint compares an installed research record without running it.
"""
import argparse
import hashlib
import io
import json
from pathlib import Path
import sys
import zipfile

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
ARCHIVE = "1cd1084941b8d01743b0f3e592ba634e0e6cd1110bbba8f8b958af17f65a1cf9"
S = 10000


def sha(data):
    return hashlib.sha256(data).hexdigest()


def encode(value):
    return json.dumps(value, sort_keys=True, separators=(",", ":")).encode()


def generate():
    archive = ROOT / "foundry/reference.zip"
    raw = archive.read_bytes()
    if sha(raw) != ARCHIVE:
        raise ValueError("PhiBot reference mismatch")
    sys.path.insert(0, str(archive))
    import numpy as np
    from specialists.scientist import DOMAIN
    from specialists.train import partitions
    if np.__version__ != "2.3.5":
        raise ValueError("Use the pinned NumPy 2.3.5")
    with zipfile.ZipFile(io.BytesIO(raw)) as z:
        config = json.loads(z.read("specialists/config.json"))
    known = set()

    def features(row):
        return tuple(round(x*S) for x in DOMAIN.encode(DOMAIN.validate(row)))

    for part in partitions(DOMAIN, config).values():
        known.update(map(features, part))
    result = dict(archive_sha256=ARCHIVE, generator="specialists.scientist", scale=S,
                  seed=4201265, streams=[19, 20], schema="phimada.sampling.dataset.v1")
    # Replay R3 streams to exclude quantized matches with known training and evaluation data.
    for stream, count in [(16, 1152), (17, 144), (18, 144), (19, 96), (20, 24)]:
        rng = np.random.default_rng(np.random.SeedSequence([result["seed"], *b"scientist", stream]))
        batch = []
        for _ in range(count):
            row = DOMAIN.sample(rng)
            x = features(row)
            if x in known:
                raise ValueError("Quantized overlap with an earlier partition")
            known.add(x)
            batch.append([*x, *(round(y*S) for y in DOMAIN.target(row))])
        if stream >= 19:
            result["train" if stream == 19 else "holdout"] = batch
    return result


def trunc(n, d):
    return (1 if n >= 0 else -1) * (abs(n) // d)


def predict(w, x):
    return trunc(sum(a*b for a, b in zip(w, x, strict=True)), S)


def reference(data):
    def split(rows):
        return [([S] + [2*t-S for t in row[:5]], row[5:]) for row in rows]

    train = split(data["train"])
    test = split(data["holdout"])
    if len(train) != 96 or len(test) != 24 or len({tuple(x) for x, y in train+test}) != 120:
        raise ValueError("Bad split")
    heads, total, baseline = [], 0, 0
    for i in range(3):
        mean = sum(y[i] for x, y in train)//len(train)
        w = [0]*6
        for _ in range(80):
            residual = [y[i]-predict(w, x) for x, y in train]
            w = [v+trunc(sum(r*x[j] for r, (x, _) in zip(residual, train, strict=True)),
                         S*4*len(train)) for j, v in enumerate(w)]
        heads.append(w)
        for x, y in test:
            total += abs(max(0, min(S, predict(w, x)))-y[i])
            baseline += abs(mean-y[i])
    return dict(schema="phimada.sampling.linear.v1", dataset=sha(encode(data)),
                authority="none", epochs=80, scale=S, weights=heads,
                holdout_absolute_error=total, mean_baseline_error=baseline, denominator=72*S)


if __name__ == "__main__":
    p = argparse.ArgumentParser()
    p.add_argument("--regenerate", action="store_true")
    p.add_argument("--checkpoint", type=Path)
    args = p.parse_args()
    raw = (HERE/"sampling-v1.json").read_bytes()
    data = json.loads(raw)
    if raw != encode(data) or (args.regenerate and raw != encode(generate())):
        raise ValueError("Sampling data mismatch")
    expected = encode(reference(data))
    if args.checkpoint and args.checkpoint.read_bytes() != expected:
        raise ValueError("Checkpoint mismatch")
    print(expected.decode())
    print("checkpoint_sha256", sha(expected))
