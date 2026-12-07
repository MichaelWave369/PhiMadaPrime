# First Office R1.3: PhiVital and GPU boundaries

## Inspected revisions

- [PhiGPU main `98617e5`](https://github.com/MichaelWave369/PhiGPU/tree/98617e506fdc58ab024bfd2cefd2835b8c2c55d2): the [Windows collector](https://github.com/MichaelWave369/PhiGPU/blob/98617e506fdc58ab024bfd2cefd2835b8c2c55d2/scripts/windows_pci_inventory.ps1) reads only present PCI/PnP display identities and selected location properties. [Intake](https://github.com/MichaelWave369/PhiGPU/blob/98617e506fdc58ab024bfd2cefd2835b8c2c55d2/docs/h01-evidence-intake.md) treats repeatable captures as review evidence, not GPU admission. Its logical resource ledger, synthetic command scheduler, and CPU references are not VRAM or an inference driver.
- [PhiVital369 main `c15469f`](https://github.com/MichaelWave369/PhiVital369/tree/c15469f9a08945d25e90e644aa14ac1f8eaede85): [the v1 loopback API](https://github.com/MichaelWave369/PhiVital369/blob/c15469f9a08945d25e90e644aa14ac1f8eaede85/docs/API.md) requires the operator credential even for GET snapshots. The ingestion credential cannot read snapshots. [Host and NVIDIA adapters](https://github.com/MichaelWave369/PhiVital369/blob/c15469f9a08945d25e90e644aa14ac1f8eaede85/crates/phivital-adapters/src/lib.rs) distinguish OS observation from the optional, driver-reported `phivital gpu` CLI. The [snapshot implementation](https://github.com/MichaelWave369/PhiVital369/blob/c15469f9a08945d25e90e644aa14ac1f8eaede85/crates/phivital-app/src/service.rs) does not expose that GPU CLI output. Physical fixtures and companion adapter fixtures do not establish live hardware readings.

## Office behavior

The native telemetry control is opt-in. For a trusted already-running PhiVital369 operator session on port 8369, supply its operator key to the **Office process environment** as `PHIMADA_PHIVITAL_TOKEN` before launch. Do not submit the key in an Office form, paste it into chat, save it in the registry, or use an operator key for an untrusted local service. Never expose port 8369 outside loopback. Without the variable, the connector makes no request.

An explicit refresh makes a read-only GET to `http://127.0.0.1:8369/api/v1/snapshot` with no proxies or redirects, a three-second request limit and 4 MiB body limit. The projection excludes host PID, worker scope/command IDs, source descriptions from arbitrary producers, permissions, observations' values, and raw ledger content. It retains qualified provider-reported OS aggregate CPU/memory, disposable worker witness state and counts of readings by original evidence class. A fresh snapshot timestamp qualifies the envelope, not the recency of each underlying reading. The inspected source revision qualifies the contract, not the identity of the responding binary. A local process with access to the environment or the bound port is outside the trust boundary. Office never starts PhiVital, invokes its GPU CLI, writes to its ledger, or calls its recovery API.

No GPU allocation path has been qualified. Device identity, host RAM, an archived capture, or a synthetic physical measurement cannot be used as available VRAM. GPU admission therefore fails closed; this is not a promise that a separate external service is CPU-only or can be cancelled by Office. The Rust Foundry remains scoped to CPU.

## Windows field checks

1. Launch Office without `PHIMADA_PHIVITAL_TOKEN`; verify the connector says `NOT_CONFIGURED` and GPU admission stays unavailable.
2. With a trusted, already-running PhiVital instance and the operator key scoped to the Office process, refresh and compare snapshot time and available aggregate fields with PhiVital's Observatory. No extra service or driver is installed. Missing values may be null. Refreshing must not create a worker, permission, or new Office dispatch.
3. If choosing to use an already-running disposable demo, confirm counts labeled `SIMULATED` remain counts only. The worker's displayed state belongs to PhiVital's disposable process, not an Office inference. Remove the local opt-in variable after the test. A bad key, stale/incomprehensible snapshot, or absent service must never be shown as known hardware or capable execution.

Automated tests use synthetic JSON and a mock loopback server. They do not verify live WaveLab telemetry or GPU memory.
