# First Office R1.3: Operation Native Foundry — qualification follow-up

This change starts from [merged PR #70](https://github.com/MichaelWave369/PhiMadaPrime/pull/70),
main `cdd8c7f028b479d48d3d8d51b62d366fbcc1d7ec`. Its source-head
[Windows build / packaged inference](https://github.com/MichaelWave369/PhiMadaPrime/actions/runs/47758148691),
[frontend and contract tests](https://github.com/MichaelWave369/PhiMadaPrime/actions/runs/47758148363)
and [isolated browser tests](https://github.com/MichaelWave369/PhiMadaPrime/actions/runs/47758148416)
passed. The earlier [R1.3 provenance notes](first-office-native-registry.md)
also retain the R1.2 baseline and original artifact hashes. No
original checkpoint, reference archive, source evaluator, validator, or NumPy
reference was changed in this follow-up.

## Survey and implementation boundaries

| Source inspected | Verified interface / format | Use in Office or limitation |
| --- | --- | --- |
| [PhiMadaPrime main](https://github.com/MichaelWave369/PhiMadaPrime/tree/cdd8c7f028b479d48d3d8d51b62d366fbcc1d7ec) | Native Tauri bridge to fixed packaged Foundry and Ollama loopback. Public Pages has no native runtime. | Preserves both native lanes; one shared admission slot and native-only registry. |
| [PhiBot Foundry](https://github.com/MichaelWave369/phibot/tree/cd5c5f5c406e5788b8ad9fa34ab20aeaab4353bd/model-foundry) | Nine trained F32 MLP checkpoints in original JSON encodings; Designer has design and critic heads. The pinned Rust numeric executable accepts bounded feature matrices and validates identity/shapes; Python retains domain transforms, validators and inert exports. | Same original weights, same precision, no fallback if engine/worker or checkpoint fingerprint mismatches. NumPy stays the development reference, not the normal inference path. |
| [PhiServe](https://github.com/MichaelWave369/PhiServe/tree/9c341cdb9dc24a590e78ca0e51a44a958b2844f7) | Experimental llama.cpp-backed GGUF serving, separately installed server, default loopback 11435. `/health`, `/api/tags`, `/api/ps` report service/aliases/residency. Separate opt-in queue contract; no worker-stop guarantee for an in-flight generation. | Explicit read-only observer distinguishes advertised and resident aliases. No credentials sent, no server launch, no automatic requests when the view mounts. A loopback response does not prove build identity or bind the resident alias to selected GGUF bytes, so no Office inference dispatch. |
| [PhiStream](https://github.com/MichaelWave369/PhiStream/tree/3dbffe98092bb17843c6ed3d4ff6b129c71a7436) | Research safetensors/MLP and restricted Llama token-ID experiments; hardware advisor emits `PHISTREAM_HARDWARE_SNAPSHOT_V1` from explicit OS/Torch probes. Not a production GGUF chat runtime. | Validate one selected existing snapshot against the pinned public contract and display a sanitized, hashed historical projection. No probe, Torch install, download, device name, private path or GPU grant. |
| [PhiGPU](https://github.com/MichaelWave369/PhiGPU/tree/98617e506fdc58ab024bfd2cefd2835b8c2c55d2) | Windows PCI/PnP identity observations and logical/test interfaces; PCI identity is not free VRAM or a physical inference driver. | No inference execution or GPU admission derived from PCI or synthetic evidence. |
| [PhiVital369](https://github.com/MichaelWave369/PhiVital369/tree/c15469f9a08945d25e90e644aa14ac1f8eaede85) | Authenticated local v1 snapshot; OS aggregate and disposable worker witness can be returned, with classified reading provenance. NVIDIA CLI output is not live GPU memory in that snapshot. | Opt-in, bounded read-only [telemetry adapter](first-office-telemetry.md). No recovery, writes, new worker, or synthetic readings described as hardware. |

The separate Ollama inventory uses fixed loopback 11434 with no proxy/redirects.
The provider-advertised model digest, size, architecture/family, format and
quantization are stored where reported; their presence is **not** evidence of
raw checkpoint bytes, execution, or residency. The existing generation lane
limits incoming brief length, context/output tokens, provider-advertised model
size (12 GiB), connects in three seconds, limits its inventory request to ten
seconds and its generation request to 300 seconds. It requests zero GPU layers.
It does not claim actual device placement or trust a remote/cloud-labeled model.

## Registry and job lifecycle

- Native **ThinkTank → Model Registry** reconstructs Foundry's nine immutable
  manifests and opens the per-user versioned local registry. Native **Model
  Foundry** checks the actual installed worker and original checkpoints;
  without an attested catalog in the current Office process, Foundry entries
  remain source pins, not a worker availability claim.
- A Windows-owned picker passes one operator-selected GGUF directly to Rust.
  The renderer cannot pass a path to either picker. Network/mapped drives,
  non-fixed drives, symlinks/reparse points and invalid files are rejected.
  GGUF v2/v3 little-endian header and tensor-table metadata is bounded; the
  chosen regular file is streamed under a 32 GiB cap and a 180-second
  best-effort hashing deadline (a blocked operating-system read is not
  force-canceled). It is neither copied nor loaded. Persist SHA-256, basename,
  declared metadata, and inventory-only status. A file change detected during
  the read refuses admission. This is not a guarantee against concurrent
  same-account manipulation. A GGUF file can be well-formed but unsupported
  for execution. Unknown license, capability, placement, or parameter metadata
  remains unknown. Declared GGUF license is not authenticated.
- Local registry generations use checksummed, fully flushed records and atomic
  no-replace publishing. Requires a filesystem with hard links (e.g. NTFS).
  Keep a bounded recovery history; on restart the last intact generation can
  be restored. Saved provider advertisements are historical until refreshed.
  No checkpoint bytes, absolute selected-file paths or credentials are stored.
- Exactly one Office admission per local Office data directory, shared between
  the Foundry worker and Ollama. A request is tied to a fresh UUID. The native
  section exposes active status and the latest durable terminal receipt.
  Interruption never reruns a job or resurrects authority. Startup reconciliation
  records an interrupted local attempt as worker state unknown; it cannot
  establish that a separate service stopped.
- Cancellation immediately records the request and prevents a successful result
  from being accepted if cancellation wins the commit race. The fixed worker is
  allowed to drain within its original deadline; exit observation is not a
  claim that descendants were actively killed. For a Foundry deadline,
  termination of the direct subprocess is attempted, not claimed for the tree.
  An Ollama request may continue until its deadline or provider response; the
  Office drops its result and cannot promise the external provider stopped.
  The slot remains occupied while Office is settling the request.
- GPU jobs are not admitted. This release does not combine weak signals into a
  fit estimate. Imported hardware snapshots never become live observations.
  No public UI data path, automatic download, service provisioning, or repo
  authority was added.

## Reproduce

From the exact draft checkout, use a private build/test machine and an existing
Rust toolchain (Rust 1.89+ for standard file locking; tested with 1.100.1),
Node 22+ and the pinned project dependency lock files:

```sh
npm ci --ignore-scripts --no-audit --no-fund
npm test
npm run build
npx playwright install chromium
node scripts/office-native-ui-smoke.mjs
cargo test --locked --manifest-path src-tauri/Cargo.toml --no-default-features --lib
python -m unittest discover -s tests -p 'test_*.py'
python scripts/prepare-foundry.py
cargo build --locked --release --manifest-path foundry/native/Cargo.toml
python scripts/prepare-foundry-native.py
python foundry/test_office_worker.py   # NumPy 2.3.5
python foundry/test_native_parity.py
```

The Windows workflow stages the pinned executable, freezes the worker, tests
all nine source and packaged paths, runs the Rust host round trip with the
actual packaged Windows worker, and assembles the unsigned NSIS package.
The new Chromium check uses the built production web UI with **mocked Tauri
IPC**, blocks non-loopback browser requests, and covers public isolation,
pathless native selection and cancel/result suppression. It is not a Windows
WebView test or lived hardware observation. The parity test uses 330 synthetic
vectors on all ten real learned heads with a maximum tolerated absolute
difference of 3e-6. The separate worker suite uses real original weights and
one source example per domain; it checks structures, generated artifact and
input hashes and corrupt/substituted input refusal. This does not rerun
historical model training, nor does it establish qualitative equivalence on
arbitrary workloads.

## WaveLab field acceptance, not performed by this change

1. From the exact successful draft head's Actions run, verify the downloaded
   unsigned Windows artifact and its reported SHA-256. Launch only if you
   trust that artifact; no permission or security setting should be changed.
   Confirm the normal Office, Mission Board and Foundry views still open.
2. Open **ThinkTank → Model Registry**. Confirm the nine pinned entries before
   connecting a provider. In **Model Foundry** verify the catalog, run Designer
   and one other approved sample, then check the proposal and job receipt.
3. In **Model Registry**, select one known local GGUF on a fixed disk; compare
   the hash with `Get-FileHash -Algorithm SHA256`. Confirm inventory-only status,
   and that a malformed test GGUF is refused. Close and reopen the Office:
   confirm the fingerprint survives and stale runtime evidence isn't promoted.
4. If your trusted local Ollama is already running, refresh inventory, generate
   a short non-sensitive plan and request cancellation while busy. Confirm
   no successful result is admitted after the cancel wins, and read the
   worker-effect limitation on the receipt. Try both lanes while one is busy
   and confirm the second request is refused. No forced OS termination is
   needed for this walkthrough; hard interruption is covered with fixtures.
5. If trusted PhiServe is already running, compare its reported aliases and
   residency without submitting anything. Optionally select an existing
   PhiStream snapshot; its projection remains historical. Follow the
   [PhiVital opt-in checklist](first-office-telemetry.md). Verify that
   absent/unknown VRAM and any synthetic telemetry leave GPU admission denied.

R1.4 is out of scope. This draft neither merges nor deploys anything.
