# ΦEpisteme · Native research desk R0.1

This is the first narrow implementation slice of the supplied ΦEpisteme roadmap, integrated into the existing PhiMadaPrime ThinkTank. No new repository. Desktop-only. Open **ThinkTank → ΦEpisteme → Run FT-0 finite check** in a build containing this patch. Normal browser/Pages users do not see the tab. The app has no automatic dispatch or promotion.

## Intentionally fixed experiment

For base-12 digits, the core ID is 144d + 12p + r, with three digits (1,728 labels). Appending the layer as the most significant digit gives 1728l + 144d + 12p + r (20,736 labels). Rust checks encode-then-decode and decode-then-encode for the entire finite products. Python independently enumerates lexicographic tuples and the explicit positional weights. It recomputes the same deterministic mapping fingerprint and rejects changed claims or authority. The browser receipt validator compares to the fixed oracle snapshot, not to a model's judgment.

The receipt hashes the exact ASCII statement and a separate canonical mapping stream: ASCII domain marker `phimadaprime.episteme.ft0.mapping.v1` followed by LF, then each `width|id|comma-separated digits` row followed by LF, width 3 before 4, ascending ID. No timestamps or machine-dependent measurements are present. A digest binds data; it does not authenticate an issuer.

| Capability | R0.1 |
| --- | --- |
| Native finite arithmetic | Implemented, fixed built-in fixture only |
| Independent validation | Python standard-library oracle, no execution of receipt content |
| Lean / formal proof | NOT_RUN |
| User-supplied Atlas / coefficient audit | Not read, bundled, executed, or checked |
| Memory, agents, filesystem, network and repository actions | Not connected to this desk |
| Review or canon promotion | Not implemented; authority is none |

This is a standard finite mixed-radix check, not novel mathematics, empirical evidence, or a claim about geometric/physical dimensions. The roadmap's research headline claims are not imported as verified results.

## Source continuity

PhiMadaPrime starting point: `b005a9a178658f806ce6d4b9c38c4e120be90e46`. Pinned upstream references were inspected for their stated roles, not installed or called:

- [PhiDiscovery](https://github.com/MichaelWave369/PhiDiscovery/tree/bb51df2fa556e9df1dba5bf14528ae725fc0fbc1)
- [PhiProof](https://github.com/MichaelWave369/PhiProof/tree/a1bae053b25b359e373445aed146de592c7d6186)
- [axiomforge-ledger](https://github.com/MichaelWave369/axiomforge-ledger/tree/a045598b151035ba29a0611186c91aca69a8c1bf)
- [Riemann-Proof-Audit](https://github.com/MichaelWave369/Riemann-Proof-Audit/tree/d293d3ee14c3aea0812afdb65f2c2811dbf6483a)
- [XiPhiOmega](https://github.com/MichaelWave369/XiPhiOmega/tree/6d9266b4d19ee69639f89c497e0ff741f84eeaf3)

PhiDiscovery remains the intended evidence triage bridge. PhiProof and AxiomForge are intended checker/receipt integrations, not workers this patch starts. Riemann-Proof-Audit remains static intake, not proof execution. XiPhiOmega is an exact-arithmetic reference; no external code or private data is incorporated here.

## Reproduce

```sh
cargo test --locked --manifest-path src-tauri/Cargo.toml --no-default-features --lib episteme
cargo run --locked --quiet --manifest-path src-tauri/Cargo.toml --no-default-features --example episteme_ft0 > ft0.json
python3 integrations/episteme/verify_ft0.py ft0.json
python3 -m unittest discover -s integrations/episteme
npm test
npm run build
```

The existing Windows Office pipeline builds the desktop application. Field acceptance still requires a separately isolated Windows run of the exact binary; do not infer WebView execution from a successful bundle. Next: versioned evidence intake and a bounded PhiDiscovery adapter before admitting any external verifier or canonical record.

Local qualification: the 635-test frontend suite and the production frontend bundle passed. A Chromium test loaded the built UI with all external requests blocked, checked public-tab absence, then exercised ready/success/invalid/failure with a mocked desktop bridge. This does not certify native IPC at runtime. The first native compile rejected direct LowerHex formatting of the sha2 0.11 digest array (E0277); the implementation now encodes bytes explicitly without changing the hash contract.
