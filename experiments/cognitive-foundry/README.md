# PhiScientist CPU-001

This executable experiment trains the original small PhiScientist architecture on fresh original procedural examples, not public scraped or private conversation data. The pinned MIT PhiBot archive supplies the original generator, teacher, validator, NumPy architecture and optimizer, unchanged. The original 2,787-parameter checkpoint is read from the archive after a digest check and is never rewritten. The stored source commit is the pinned upstream PhiBot revision used by the existing Office Foundry.

| Candidate | Sampling-policy MAE, lower is better | Original validator |
|---|---:|---:|
| Fresh PhiScientist | 0.00533937 | 144/144 |
| Inherited PhiScientist | 0.00537017 | 144/144 |
| Train-only deterministic ridge | 0.01522060 | 144/144 |

The preregistered gate passes on the narrow synthetic benchmark. The small improvement over the inherited checkpoint (0.57%) is neither a significance result nor evidence of broader generalization. All three met the sample-rate threshold on 144/144 examples, but met the window threshold on only 139/144. Differences and all retained rows are in the evidence. This is review-eligible, **not promoted**, with authority `none`.

## Provenance and separation

- 1,152 training, 144 validation, 144 held-out briefs from separate deterministic seed streams. Duplicate exact briefs and exact encoded float32 features are excluded across all new splits and all 1,440 reconstructed known original recipe rows. Upstream original recipe canonical hash also matches the archived original manifest's declared `train_config_sha256`.
- The held-out labels are first produced after checkpoint bytes are committed. Selection is the original optimizer's minimum validation loss (epoch 62 of 64); ridge is fit on train only and clipped to the original output range. This is a deterministic synthetic same-domain teacher benchmark, not an evaluation on real signals or a semantic near-duplicate test.
- Initial run hit the enforced 128 KiB per-file cap while writing the expanded raw evaluation and is retained as `initial-output-cap-failure.json`. No evaluation result was issued for that attempt. The final packaging uses explicit columnar arrays to keep the same validation under the cap; the seed, data, training parameters and gates did not change. Neither artifact was installed in the live registry.
- Candidate artifact, per-row outcomes, validation history, manifest and provenance are fingerprinted. These are hashes for reproducibility, not signatures or authority.

## Reproduce

Use an isolated **Linux** environment with Python 3.12 (recorded 3.12.16) and installed NumPy 2.3.5:

```sh
python experiments/cognitive-foundry/reproduce.py --out /tmp/phiscientist-001-a
python experiments/cognitive-foundry/reproduce.py --out /tmp/phiscientist-001-b
cmp /tmp/phiscientist-001-a/SHA256SUMS /tmp/phiscientist-001-b/SHA256SUMS
(cd /tmp/phiscientist-001-a && sha256sum --check SHA256SUMS)
python experiments/cognitive-foundry/verify_rehearsal.py /tmp/phiscientist-001-a
```

The launcher takes a new output directory; it cannot overwrite prior evidence. Linux hard limits pin the child to one logical CPU, force single BLAS/OpenMP threads, cap CPU time at 20 seconds, wall time at 25 seconds, address space at 768 MiB, and each output at 128 KiB. No GPU, training input picker, inference provider, download, or subprocess other than the dedicated worker. These are process bounds, not an adversarial OS/network sandbox; run offline. Native Windows training enforcement is deliberately unavailable. Two separate Linux processes reproduced byte-identical results in the recorded environment. Exact floats can drift with Python math, NumPy, BLAS or platform; do not silently replace the retained hashes.
