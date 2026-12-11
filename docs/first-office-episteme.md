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

## R0.2: Offline PhiDiscovery question plan

After **Run FT-0 finite check**, open **PhiDiscovery offline review**. Copy the read-only packet to a UTF-8 file such as `ft0-packet.json`. From the checkout, run:

```sh
python3 -B integrations/episteme/review_ft0.py ft0-packet.json
```

Paste the exact stdout into the desk and choose **Compare review output**. This compares against a pinned deterministic result; it does not attest who ran the reviewer. The app never runs the Python command, opens files, copies data automatically, contacts PhiDiscovery or a model, or grants a capability. It has no new native IPC. The CLI only handles the exact built-in FT-0 finite receipt and produces JSON on stdout; it accepts no paths, sources or tools from that packet.

PhiDiscovery Assumption Challenger is pinned to [bb51df2](https://github.com/MichaelWave369/PhiDiscovery/tree/bb51df2fa556e9df1dba5bf14528ae725fc0fbc1). Its unchanged engine, challenge module and package metadata are copied under their included MIT license. The local adapter supplies a finite-math-only domain registry with no special rule and rejects other domains. The runner pins the actual executed source bytes and does not load installed PhiDiscovery packages, network/model modules or unrelated domain plugins. This is a trusted offline checkout, not a sandbox for arbitrary third-party code.

The actual challenge report says **insufficient evidence** at the *empirical-review* gate, with zero eligible supporting records. That does not negate FT-0's separate exact finite check. The plan records assumptions, two competing error hypotheses, a boundary test and three review questions. It is neither a proof nor an independent human reviewer. The receipt, packet and input bundle are hashed separately; canonical hashing here is sorted-key compact UTF-8 JSON, restricted to this fixed ASCII-keyed envelope. Hashes are not signatures.

CI now reproduces the packet from the actual native example output and compares the replay to the committed report. The retained R0.2 packet was also built from the previously passed native FT-0 receipt (raw SHA-256 `1835b55f6b484de5c2029521324636222d52008d046e35a7ab37c7dd69f7167f`); two fresh offline runs emitted identical review bytes (`f09df19d9f8ff482915f08cef46ed24d669f056a6fba5220a0037c3b329d28b9`).

## R0.3: FT-0 formal replay

Four theorems now formalize the two inverse directions on `Fin 12 × Fin 12 × Fin 12 ↔ Fin 1728` and `Fin 12 × Fin 12 × Fin 12 × Fin 12 ↔ Fin 20736`. The proof uses core Lean only. The separately compiled `Contract.lean` asserts the exact encoder and decoder definitions and the four theorem types. The unchanged FT-0 finite receipt is still scoped to its native run; ThinkTank now shows the external formal replay in a separate read-only section only for the matching statement digest.

Linux x86_64 replay uses the [official Lean 4.36.0 release](https://github.com/leanprover/lean4/releases/tag/v4.36.0), archive SHA-256 `2b7ab1ed8b92d2e6abfaf41344823b510064dbc9c0260cac73eb496ab2dea6eb`. No Mathlib or other package is installed. Extract that verified archive into a private scratch directory and run:

```sh
python3 -B integrations/episteme/lean/replay.py /path/to/lean-4.36.0-linux /path/to/lean.tar.zst
```

The runner checks exact proof-source and binary hashes, uses a fresh work directory, compiles the proof and contract, and exports exactly the four requested theorem roots with their dependency closure. It checks the export digest and theorem declarations before replaying it through both the official Lean kernel and the separately implemented [con-leche kernel](https://lean-lang.org/doc/reference/latest/External-Kernels/) in verified mode. Con-leche accepted 1,417 declarations in the export closure; that is not 1,417 new FT-0 theorems. The two kernel implementations share the pinned release and the same exported input; toolchain and export provenance still matter.

All four theorems transitively depend on **propext** and **Quot.sound**; no `sorryAx`, custom axiom, or computational trust axiom was reported. Controls: a false equality refused, an admitted theorem refused with warnings treated as errors, a changed coefficient refused by the definition contract, and an otherwise compiling custom axiom refused by the policy. Two fresh replay receipts matched byte for byte. The exporter emits 5,020,278 bytes for this closure; its SHA-256 is `58688bdb9dc26171405298a50362b8eec02c91aaa827b77badcd1b88bd9084f3`.

Scope: mathematical mixed-radix arithmetic only. No proof of the Rust implementation itself, physical dimensions, Atlas data fidelity, or empirical evidence. The native finite check is still useful as a cross-language implementation comparison; PhiDiscovery remains a separate question ledger. No new IPC, external candidate compilation, desktop Lean installation, repository action, or canon promotion. The proof runner is **not** a sandbox for user-supplied Lean code.
