# Operation Metamorphosis · M02 · Portable ΦSkillPacks

M01 is the private record of a desk's experience. A ΦSkillPack is a separate,
portable **curriculum**, not a qualification or a transcript. The initial
reader supports the built-in Academy v1 lessons only.

## In the desktop app

1. Open **Working Office → Task inbox → Academy → ΦSkillPacks**. Choose a
   stage and one or two courses. **Download current curriculum** writes a
   versioned `.phiskillpack` download for that draft plan.
2. On another compatible installation, select the pack and **Inspect
   SkillPack**. Optionally compare the internal digest conveyed independently.
   Inspection changes no plan, transcripts, job histories or model state.
3. **Use as unsaved study plan** copies only the reviewed stage and course
   indices into the current Academy editor. Use the existing **Save study
   plan**, or discard it. Staging and sending an exercise are separate
   existing actions. Imported materials do not imply that a desk has learned
   anything.

## Format and custody

Schema `phimada.academy.skillpack.v1`, curriculum `academy-v1`. The body
contains an ID, stage and ordered course IDs, built-in instruction text,
reader/application prerequisites, nine public known-answer practice sets and
the scorer contract. Only those fields are accepted. Exact UTF-8 canonical
JSON is required: keys sorted lexically, array order preserved, no trailing
newline, and SHA-256 over canonical `[schema,body]`. The 32 KiB size cap is
checked before reading in the UI and again during validation. The reader
regenerates the known curriculum and compares the entire packet, so unknown
data, duplicate keys, changes re-sealed by the sender, and unsupported versions
are refused. A valid but different built-in selection is still a valid pack;
use the independent digest to pin the intended one. A digest is not a signature.

The generator takes only stage and course indices; it cannot export a worker
name, profile, fingerprint, prompt from a private assignment, run, receipt,
transcript, wallet, credential or authorization. Instructions are reconstructed
from the local built-in Academy catalog rather than admitted as arbitrary text.
M01's stored format and educational records are unchanged. The SkillPack
panel and validator are excluded from Public Pages.

## Reproduce without desktop or Ollama

```sh
node scripts/academy-skillpack.mjs export 0 2,3 > scheduling-memory.phiskillpack
node scripts/academy-skillpack.mjs inspect scheduling-memory.phiskillpack
npm test
npm run build
node scripts/academy-smoke.mjs
```

The smoke test uses synthetic IPC. Native Windows file downloads, file selection
and the operator's actual environment remain field checks. No inference,
training, model downloads, repository actions, payroll, staff changes or
promotions are introduced.

**Next rung after review: M03.** Freeze separate unseen transfer examinations
and a reviewer contract that never puts held-out answers in a ΦSkillPack.
Matching its public practice fixtures is reproducibility evidence, not an
independent transfer exam.
