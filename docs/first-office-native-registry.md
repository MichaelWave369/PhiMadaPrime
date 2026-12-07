# First Office R1.3: Native Model Registry and Rust Foundry

## Baseline and provenance

- PhiMadaPrime PR #69 merged at `00cdefcd256df8ec02de0c1ac38aae74f02c2371`,
  the observed main HEAD before development (tree `50652385d6b1d36bc5e09bfe188ebe13aa37ad30`).
  At PR head `b4906578019a5de3e827649f9d467c283d532751`, the [Windows build and native core](https://github.com/MichaelWave369/PhiMadaPrime/actions/runs/47754553585),
  [frontend/contract CI](https://github.com/MichaelWave369/PhiMadaPrime/actions/runs/47754553649)
  and [isolated browser checks](https://github.com/MichaelWave369/PhiMadaPrime/actions/runs/47754553642) succeeded.
  These are observed check runs, not an assertion about private branch-protection settings.
- The unchanged [PhiBot source revision](https://github.com/MichaelWave369/phibot/tree/cd5c5f5c406e5788b8ad9fa34ab20aeaab4353bd/model-foundry/native)
  provides the Rust numeric evaluator. Its vendored source SHA-256 is
  `25812067ccf8111d0c3dd54b8d3844bf18f5a0cab2657b90b5a4d30f4f79e0f8`;
  upstream's Cargo files are copied byte for byte as well. The existing MIT
  licensing is retained. No PhiBot repository writes.
- The unchanged reference ZIP SHA-256 is
  `1cd1084941b8d01743b0f3e592ba634e0e6cd1110bbba8f8b958af17f65a1cf9`.
  The registry embeds the exact original manifest values, including checkpoint,
  dataset, training configuration and receipt fingerprints. No weights or
  archived evaluation bytes were replaced or regenerated.

## Use and boundaries

1. Open **ThinkTank → Model Foundry → Verify local model registry** in the
   matching Windows build. The registry admission checks the packaged worker and
   its Rust evaluator pins, exact manifest values, specialist identities, and all
   nine loaded checkpoints. No inference occurs during inventory.
2. **Download verified registry snapshot** produces deterministic local JSON
   (`phimada.foundry.registry.v1`). It separates checkpoint identity from live
   inference and explicitly labels benchmark evidence archived. The registry has no
   repository, device, download, training, or dispatch authority.
3. Run a chosen specialist with an explicit structured brief. Arithmetic comes
   from the original PhiBot Rust evaluator on CPU. The fixed packaged Python/NumPy
   adapter still handles feature and artifact transformations, domain validation
   and export. A missing or mismatched runtime fails closed, without a NumPy
   inference fallback. No Ollama is required for this Foundry lane; the separate
   Dream Desk/Ollama lane is unchanged.
4. The proposal retains its upstream input/artifact/checkpoint digests and adds
   worker, native evaluator and archive fingerprints. Export is manual and inert.
   Monday Local and ORI are not invoked. Public Pages has no native Foundry panel
   or runtime data path.

The app hashes the fixed worker before spawning, and the trusted worker verifies
the fixed evaluator and checkpoint pins before inference. These build-time hashes
detect mismatched bytes relative to the matching Office executable. They are not
signatures, a sandbox, or a guarantee against an already compromised user account,
an untrusted Office executable, or concurrent mutation of the installed bundle.
Comparison tolerances do not promise bit-identical floats across compilers/CPUs.
Original domain checks are structural, not proof of correctness for real projects.
The existing bounded sidecar and single-flight request guard remain. There are no
automatic retries, checkpoint writes or new background processes.

## Reproduce from this checkout

Use an isolated development machine, not a WaveLab install. The Windows CI job
stages the evaluator, runs source and frozen worker tests, exercises the frozen
worker through the actual Rust bridge, and validates the Windows app/installer.
The Windows artifact is unsigned.

```sh
python scripts/prepare-foundry.py
cargo build --locked --release --manifest-path foundry/native/Cargo.toml
python scripts/prepare-foundry-native.py
# Requires the existing Foundry build dependency NumPy 2.3.5.
python foundry/test_office_worker.py
python foundry/test_native_parity.py
cargo test --locked --manifest-path src-tauri/Cargo.toml --no-default-features --lib
npm ci --ignore-scripts
npm test
npm run build
```

Observed on Linux with Rust 1.100.1, Python 3.12.16 and NumPy 2.3.5:
619 frontend tests, 58 inherited Python tests, nine native-core tests, and all
three Foundry worker tests passed. The worker exercised nine real original weights;
restoring isolated copies after a missing evaluator, altered evaluator, altered
pin and tampered checkpoint restored admission. Direct reference parity used 330
synthetic vectors across ten heads (including Designer's critic). The maximum
absolute difference was `5.364418029785156e-7`, below `3e-6`. The Vite build
succeeded. These tests do not repeat the historical training or holdout benchmarks.

On WaveLab, the remaining field check is installed Tauri/WebView launch, registry
verification, one edit-and-run with a known brief, and opening both local JSON
exports. No GUI acceptance, installation or upgrade on WaveLab took place.
