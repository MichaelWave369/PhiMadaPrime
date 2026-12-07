# First Office R3.0 · Operation Cognitive Foundry

Base: accepted R2.0, [PR #75](https://github.com/MichaelWave369/PhiMadaPrime/pull/75), main at `20eb35d0f3d40157f97028549e50dfcaba7773c8`. R3.0 adds a native-only ThinkTank research desk. It does not change production routing, replace original weights, start an unattended training workflow, or claim live WaveLab acceptance.

## What ran

The real inherited **PhiScientist** generator, domain teacher, NumPy MLP topology and Adam routine were taken from MIT-licensed PhiBot revision `cd5c5f5c406e5788b8ad9fa34ab20aeaab4353bd`. The trainer verified the existing bundled original archive and its original checkpoint before using the relative files. It built **5 → 48 → 48 → 3**, **2,787 parameters**, with **1,152** fitting, **144** validation and **144** fresh holdout briefs, all synthetic. Validation alone selected epoch 62. Holdout labels and scores were generated after the checkpoint was fixed. New splits used independently seeded streams and refused exact duplicate raw briefs and encoded feature vectors across all splits and the 1,440 known inherited-recipe rows. This does not prove the absence of near duplicates or procedural-family overlap; all three approaches share the same problem and teacher.

| Holdout comparison | Sampling-policy MAE (lower is better) | Domain valid | Window at least the intended decay time |
| --- | ---: | ---: | ---: |
| New CPU checkpoint | 0.00533937 | 144/144 | 139/144 |
| Original checkpoint | 0.00537017 | 144/144 | 139/144 |
| Deterministic ridge, fit to training only | 0.01522060 | 144/144 | 139/144 |

The candidate met the predefined no-regression checks; **eligible for human review, not promoted**. Its narrow 0.00003080 absolute gain (about 0.57%) is scoped to this one holdout, not evidence of broader improvement or statistical significance. The separate verifier recomputed aggregate values and gate results from all 432 rows. The first execution exceeded a per-file output cap and was denied; its failure receipt remains available. The report was compacted without changing the thresholds or model. Two completed subprocess runs then reproduced the checkpoint and evaluation bytes. Original weights and current route are unchanged.

[Experiment manifest](../experiments/cognitive-foundry/evidence/manifest.json) · [Dataset provenance](../experiments/cognitive-foundry/evidence/dataset.json) · [Evaluation](../experiments/cognitive-foundry/evidence/evaluation.json) · [Fingerprints](../experiments/cognitive-foundry/evidence/SHA256SUMS) · [First failed attempt](../experiments/cognitive-foundry/evidence/initial-output-cap-failure.json)

## Input rights and integration boundaries

| Input | What was verified and what is authorized here |
| --- | --- |
| [PhiBot original Foundry](https://github.com/MichaelWave369/phibot/tree/cd5c5f5c406e5788b8ad9fa34ab20aeaab4353bd/model-foundry) | Original MIT generator and teacher, isolated synthetic rows, checkpoints and NumPy pipeline. No broader licensing was inferred. |
| Training Material Superlists | The original was inspected. Its humor, reasoning, creative skills and anti-patterns are curriculum topics, not permissions. Exclude copyrighted dialogue, transcripts, books and open-web corpora with unverified rights. Check actual dataset terms and authorship. Verify edition, translation and jurisdiction before classifying a source as public domain. |
| Monday archives | Two candidate private corpus artifacts were located by metadata, not read or copied. Training, benchmarking with real memories and redistribution require separate purpose-specific authorization and a reviewed, rights-cleared subset. No private rows, tokens, models or weights from WaveLab enter this package. |
| [MPFB-369](../docs/first-office-operation-monday.md) and [ORI](../docs/first-office-operation-ori.md) | Reuse the existing blind questionnaire and fixed 27 scenarios, three repeats, memory-on and memory-off separately. ORI tests evidence integrity and speculation, not wit. Do not infer scores from a profile, persona text, or runtime response count. |
| [PhiLearn](https://github.com/MichaelWave369/PhiLearn/tree/3e06a6ee09362dbcb7b61eb5d0bfc019169846c1) | Actual local prompt-style learner has separate practice/holdout, observation vs simulation; not a weight trainer. Used as a review boundary, no live service. |
| [PhiGPU](https://github.com/MichaelWave369/PhiGPU/tree/98617e506fdc58ab024bfd2cefd2835b8c2c55d2) and [PhiVital369](https://github.com/MichaelWave369/PhiVital369/tree/c15469f9a08945d25e90e644aa14ac1f8eaede85) | Inventory or telemetry, especially synthetic resource ledgers and conceptual devices, are not proof of GPU capacity. GPU training fails closed; no drivers or telemetry credentials needed. |
| [PhiStream Model Forge](https://github.com/MichaelWave369/PhiStream/tree/3dbffe98092bb17843c6ed3d4ff6b129c71a7436) and [PhiServe adapter intake](https://github.com/MichaelWave369/PhiServe/blob/9c341cdb9dc24a590e78ca0e51a44a958b2844f7/docs/PHI_MODEL_FORGE_INTAKE_R01.md) | Optional future flow: approve the exact locally installed base revision, tokenizer, licensed dataset and distinct holdout by hash; use PhiStream's read-only preflight and sequence/hardware limits; approve a separate bounded local execution with a unique adapter export; independently evaluate and compare on the same base; PhiServe checks base/adapter/receipt compatibility only. No QLoRA/LoRA weights were trained or admitted here, and no downloads or process wrappers are wired into the native app. |

Portable [personality genome](../experiments/cognitive-foundry/personality-genome.v1.json) has its own revision, and explicitly binds no model, memory store, or authorization. It covers response style, skepticism, empathy, humor limits, anti-sycophancy, consented memory, identity disclosure, collaboration boundaries and uncertainty. It is not an instruction to impersonate the original hosted persona.

## Model custody and replay

The native desk verifies pinned dataset, training, candidate bytes, manifest, holdout and report fingerprints. It recomputes eligibility from the typed primary metric, the two baselines and domain validity. Inherited and candidate versions are separately named and fingerprinted. A failed evaluation cannot be selected. Only a human-confirmed decision with a checkpoint-specific review reason changes the **research pointer**; inference routing and checkpoint files never change. Rollback returns to the immediately preceding accepted checkpoint. Durable write-once events replay through existing Continuum custody, refuse stale heads, and include the bundle fingerprint. Tests demonstrated selection/rollback against a disposable profile, not an actual promotion. Hash-chaining is not tamper-proof against the same OS user replacing the entire journal. Retain last trusted heads separately. This rung has one pinned research catalog; an arbitrary or future bundle cannot reinterpret prior decisions without an explicit migration.

Training admission is the pinned Linux CPU-only CLI. The explicit command does not accept arbitrary data or commands. Hardware controls: one CPU by affinity and one numerical thread, no GPU, 20 seconds CPU, 25 seconds elapsed, 768 MiB address space, 128 KiB per file, no overwrite. Non-Linux, missing controls or mismatched original files are refused. These are resource limits, not a general-purpose sandbox. The replay uses a fingerprinted NumPy wheel and checks the actual OpenBLAS kernel and disabled optional SIMD paths in the training process. The unchanged 1e-5 holdout replay tolerance is checked against the historical run; repeated runs under the pinned profile are compared byte for byte. See the [numerical replay investigation](../experiments/cognitive-foundry/numeric-replay.md). Windows package is a review interface, not a trainer.

## Reproduce

Use an isolated Linux CPU host. Install CPython 3.12.16 and the pinned wheel in a separate environment if necessary; do not install on WaveLab just to open the desk.

```sh
python -m pip install --only-binary=:all: --require-hashes -r experiments/cognitive-foundry/requirements-replay.txt
python -B experiments/cognitive-foundry/test_math_profile.py
python experiments/cognitive-foundry/verify_rehearsal.py
python experiments/cognitive-foundry/reproduce.py --out /tmp/phiscientist-a
python experiments/cognitive-foundry/reproduce.py --out /tmp/phiscientist-b
diff -qr /tmp/phiscientist-a /tmp/phiscientist-b
python experiments/cognitive-foundry/verify_rehearsal.py /tmp/phiscientist-a
python experiments/cognitive-foundry/verify_replay.py /tmp/phiscientist-a
cargo test --locked --manifest-path src-tauri/Cargo.toml --no-default-features --lib
npm test && npm run build
node scripts/cognitive-foundry-smoke.mjs
```

### Monday benchmark and WaveLab

**Not run.** WaveLab was offline at inspection. Existing candidates (Evilguy 2 14B, Glitch V1 8B, CreativeWriter-Personality 12B, Luna 3.5 9B, Chandler Bing 3B, original Monday Local and Qwen3.5 9B baseline) therefore have no observed availability in this run and no scores. The previous Monday pairing evidence is not present-day model availability. Verify the real local inventory and explicitly approve intended roots/tags, model rights, an isolated profile, and the workload before running. Use identical reproducible inference controls where supported; keep synthetic memory-on/off conditions separate, retain raw response fingerprints and blind review; do not fine-tune or promote because of entertaining outputs. No new models were downloaded or installed.

For Windows field acceptance, open the unsigned exact-source package in an isolated existing profile, inspect **ThinkTank → Cognitive Foundry**, check pinned provenance and the comparison table, and compare the inherited pointer before and after reload. Only use a disposable profile if testing a research promotion/rollback. Do not start live benchmark runs or change models as part of the desk smoke test.
