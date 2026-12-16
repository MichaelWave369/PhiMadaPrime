# M07 · Dream Desk experience consolidation

Starting point: M06 merge `c396f4626aae09e95d713a8627e538040935a64f`.

In native Dream Desk → **Local session history → Consolidate Dream Desk experience**, select one to four saved requests and write a human interpretation. Preview checks exact native start/finish hash preimages and admission/request links. Download is a deliberate second step and rechecks the same sources before writing a private file. A selected active request is refused. Failed attempts, capped proposals and interrupted records keep their original classifications and witnesses.

An experience archive contains original native witness bytes, per-request observation metadata, and a separately labeled, unverified human note. It works offline after the original history is unavailable. No transcript edits, network requests, memory imports, qualification or promotion result from this action. For ORI, retain the file and use the existing Memory Gate separately if desired: reference its digest as a custody observation, **not** as evidence that a generated claim is true. Multiple exports of the same job share the same source receipt and do not provide independent evidence.

The export contains private prompt, reply and possibly prior-context references and errors. Review it before sharing. Prior session context referenced by ID is not automatically fetched or bundled; this verifies the captured records, not a complete conversation or the provider's model bytes. Keep an earlier archive unchanged when you revise a human note. SHA-256 pins are unsigned, not sender authentication.

To verify after restart on the reviewed source:

```sh
node scripts/verify-dream-experience.mjs dream-example.phiexperience SEPARATELY_RECORDED_DIGEST
```

The separately recorded digest is the displayed packet digest, not a whole-file checksum. Verification reconstructs the full byte-exact packet; output is a compact status without private text. The browser path uses synthetic native IPC; no Windows field acceptance or live inference claimed. No M08 work.
