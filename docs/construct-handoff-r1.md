# ΦConstruct integration R1 — inert handoff pilot

This is a new interoperability slice, not a replacement for the existing Construct program/session/work formats or the private C10 candidate. It introduces a separate envelope, `phi.construct.handoff/1`, for manual proposal review in the Office. No capability discovery confers permission.

- Authoritative contract implementation: `src/construct-handoff.mjs`.
- First producer: [FocusBridge21](https://github.com/MichaelWave369/focusbridge21), synthetic Funk-Sync parameter descriptions only.
- Test vector: `integrations/construct/funk-sync.synthetic.json`.
- Review is explicit, local and inert. Valid input returns an accepted **proposal**, always `execution: blocked` and `authority: none`. Unknown versions, extra fields, malformed data, inconsistent offsets and non-synthetic evidence are rejected. The input is not authenticated; parsed JSON is reviewed, not signatures or byte-level identity.
- The numerical bounds are synthetic fixture limits, not recommended listening conditions or evidence of health effects. A frequency difference is arithmetic, not demonstrated entrainment. No audio generation, API call, repository mutation, memory write, runtime or UI connection follows import.

Run `node --test tests/construct-handoff.test.mjs`.

## Later gates

1. Connect Office's manual review UI only after a separate review; preserve original Construct formats.
2. ΦTrust: map capability identities to an owner-verified registry, deny by default. Do not add an independent authority service here.
3. TMC: only explicitly consented, redacted, provenance-labeled receipts; no automatic storage.
4. Infinite Home / Commons: inert artifact and room binding, no runtime auto-start.
5. FocusBridge21: separately review shared audio bus integration, cancellation, device-level listening QA and meaningful evidence. ΦAgora: only approved catalog metadata or user-provided audio, never inferred clinical benefits.

The current rung is a contract + producer/consumer tests, not a live integrated deployment.
