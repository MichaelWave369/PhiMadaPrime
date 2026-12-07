# PhiScientist replay diagnosis

The original evidence under `evidence/` is unchanged. Branch-push
[run 47794415065](https://github.com/MichaelWave369/PhiMadaPrime/actions/runs/47794415065/job/146544451986)
and pull-request
[run 47794437247](https://github.com/MichaelWave369/PhiMadaPrime/actions/runs/47794437247/job/146544528753)
both matched their own repeats byte for byte, then correctly failed the same
historical comparison. Their candidate MAE differed by 0.00001923, beyond 1e-5.
The dataset fingerprint and inherited and ridge MAEs did not change.

Using the [original launcher](https://github.com/MichaelWave369/PhiMadaPrime/blob/32a5674fd29176fe2d15edeadd1ddee3984429e9/experiments/cognitive-foundry/reproduce.py),
on one Linux x86-64 host with the same CPython, NumPy and seeds, changing only
OpenBLAS selection reproduced both exact historical candidate hashes:

| Math configuration | Candidate checkpoint SHA-256 | Holdout MAE |
| --- | --- | ---: |
| OpenBLAS SkylakeX, default NumPy SIMD | `6136e4d92adea7403f4418bda1e42f3709a6be2b75d31909778d4768f1133790` | 0.00533937 |
| OpenBLAS Haswell, default NumPy SIMD | `734b579f6a1280785335c5563f9487a87bd81e0b6fc8b4675419b15e94442d4c` | 0.00532014 |
| OpenBLAS Katmai, NumPy baseline only | `fc6d7e207f2a2964858f7af100cd4a1629acb599ab644e986ed923b327ccdd32` | 0.00533937 |

This experimentally isolates a kernel choice sufficient to reproduce the
difference. The original CI logs did not record their effective CPU kernel,
so they cannot independently establish the host's actual selection.

The launcher now pins the official CPython 3.12 Linux x86-64 NumPy wheel,
its OpenBLAS binary, Katmai (which needs no AVX), and baseline NumPy dispatch.
It verifies the actual math library, kernel and one-thread setting before fitting
and records the observed profile in both linked receipts. This is a new replay
profile, not a byte-identical reproduction of the archival checkpoint. It does
not replace, promote, or reroute the reference candidate. Unrecognized profiles
are refused. CPU, memory, input provenance, temporal holdout, and historical
comparison gates are unchanged. Tests deliberately supply a different kernel or
enable optional SIMD and require refusal; the end-to-end repeat supplies
conflicting caller variables and must still produce identical output.

The replay demonstrates this bounded synthetic recipe only, not equivalent
results across arbitrary NumPy builds, architectures, GPUs or scientific workloads.
