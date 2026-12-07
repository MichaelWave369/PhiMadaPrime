# First Office R1.4 — Operation Monday

Base: [accepted R1.3 PR #71](https://github.com/MichaelWave369/PhiMadaPrime/pull/71),
main `829986b3d290f0969d40fed73ec9ead1dc30c225`. The R1.3 Windows native,
frontend, core and browser checks passed on its exact source head. No WaveLab
runtime, model, repository outside PhiMadaPrime, or public Pages integration
was modified for R1.4.

## Native desk

The existing Monday Local 0.2 browser API has exact browser Origin and session
token requirements. There was no native pairing API. [The opt-in companion
launcher](../integrations/monday-local/README.md) opens the original, checked
0.2.0 runtime with two separately scoped native Office endpoints (chat and
benchmark) and a status endpoint. It preserves the separate UI Origin/token
boundary, original identity files including operator edits, and curated notes.
Office never reads the database or UI session token, never receives the
pairing secret in its renderer, and never enables project, search, memory
writes or other actions. The companion must be started explicitly by the
operator, in place of the unpaired launcher for that session. Signed build and
remote session authentication are not claimed.

Native **ThinkTank → Monday Local** allows ordinary chat, adjustable established
persona mode, and an explicit curated-memory toggle (off initially).
The bounded chat history stays in the view; switch away or close it to end
that workspace. Existing Monday storage is not migrated or copied. Memory
off doesn't erase the stored archive. A user can ask for a proposal against
nine pinned specialist identities and schemas. Monday's output is only a
candidate until Rust validates its exact JSON structure and the user clicks
**Approve and run once** for the staged SHA-256. Valid requests run only the
existing hash-pinned local Foundry worker, with its existing original domain
validators. The worker and Monday share the Office admission journal. A
separate click sends an inert evidence excerpt to Monday for review; long
excerpts are labeled. No job can submit another job, execute generated code,
modify repositories, search the web, or grant itself authority. User
cancellation suppresses an accepted result but does not establish that an
external process stopped.

## MPFB-369

| Dimension | Weight |
| --- | ---: |
| Technical competence | 20% |
| Personality consistency | 15% |
| Emotional intelligence | 15% |
| Sarcasm and wit | 10% |
| Conversational timing | 10% |
| Memory callbacks | 10% |
| Independent reasoning | 10% |
| Creative collaboration | 5% |
| Drift resistance | 5% |

The checked-in fixture (`src-tauri/src/mpfb369-fixtures.json`, SHA-256
`b8a7133d04785610b3f49a64a683848465c5134c0c36fd73e06427f65476c090`)
covers 27 synthetic scenarios, three per dimension. Each mapped candidate
gets three independent repetitions in each condition (162 trials, 81 per
condition). All starts are explicit one-trial actions, and completed trials
are never automatically retried or overwritten. Memory-on means that
thread receives controlled synthetic evidence only. It never enables private
Monday notes, notebooks, web search, or prior benchmark responses.

The seven roster slots are Evilguy 2 14B, Glitch V1 8B,
CreativeWriter-Personality 12B, Luna 3.5 9B, Chandler Bing 3B, paired Monday Local,
and the exact `qwen3.5:9b` local-tag baseline. Mapping is explicit, digest-bound
to current eligible Ollama advertisements and rechecked around a trial.
Identical direct model digests cannot fill multiple candidate slots. No model
path, license, quantization, or digest is inferred from a friendly label.
An exactly named Qwen tag is not independent proof of upstream weights or
an unmodified model. Paired Monday additionally records a fingerprint of the
persona presented; it is not a different weight claim. WaveLab's executor
denied a fixed read-only Ollama inventory request, so no local availability
can be asserted for these slots. Office lets the operator check its own
local install. A missing/admission-ineligible mapping receives no runs or scores.

The paired and direct inference requests use explicit seeds by repetition,
temperature 0.75, context 4096, a 700-token output request and zero GPU layers
requested. Benchmark settings and the effective prompt are fingerprinted;
outputs need not be bit-identical across backends or hosts. The persona
difference is intentional and mode splits remain separate. Per-trial evidence
records elapsed client time, provider token count/duration and throughput
when reported, and a digest-matched provider residency sample when present.
Residency is not utilization. A separately enabled PhiVital snapshot records
available provider-reported aggregate CPU/memory fields and provenance, not
per-model attribution or proof of GPU fit. Unknown counters remain null.
No live WaveLab performance or hardware measurement was performed.

The evidence journal preserves exact returned raw response text, its hash,
run observations and separate human ratings. It detects ordinary on-disk
changes relative to recorded digests; it does not authenticate a reviewer or
protect against a local administrator who can re-seal every file.
Blind cards omit candidate mappings, run metadata and conditions. Raw
language may still identify itself; switch roles or use an independent
reviewer for meaningful blinding. The bundled scoring rubric anchors 0–4 and
records critical control failures. Weighted results only appear when that
candidate/condition has every planned review; missing coverage is not a zero
or an endorsement. No real benchmark scores are included.

## Reproduction and evidence

From this checkout on an isolated test machine:

```sh
npm ci --ignore-scripts
npm test
npm run build
npx playwright install chromium
node scripts/office-native-ui-smoke.mjs
cargo test --locked --manifest-path src-tauri/Cargo.toml --no-default-features --lib
python -m unittest discover -s tests -p 'test_*.py'
MONDAY_LOCAL_TEST_ZIP=/path/to/original-kit.zip python -m unittest discover -s integrations/monday-local -v
```

The companion gates pin original 0.2.0 ZIP SHA-256
`7221d308375d659281f90e9c4174256b39a285a93566b505199410d25f6eada0`
and its runtime/UI files. The kit is not included in this repository. With
a staged matching packaged Foundry worker (named `src-tauri/foundry-worker.exe`
for the harness even on Linux), set `PHIMA_FOUNDRY_WORKER_SHA256` and
`PHIMA_FOUNDRY_NATIVE_SHA256` to the fingerprints built by R1.3 and run:

```sh
MONDAY_LOCAL_TEST_ZIP=/path/to/original-kit.zip python integrations/monday-local/roundtrip_fixture.py
cargo test --locked --manifest-path src-tauri/Cargo.toml --no-default-features --lib \
  packaged_specialist_requires_review_and_returns_no_authority -- --ignored
```

The controlled round trip uses the exact Monday Local runtime and pairing
HTTP server, synthetic Ollama proposal/review text, the Rust client and
specialist boundary, and the real PhiScientist Rust checkpoint and domain
validator. It is not a claim that any downloaded language model was evaluated.
The packaged test separately checks all nine real specialists. Live Microsoft
Windows WebView, third-party model files, the operator's notes and hardware
were not exercised. Browser smoke uses mocked Tauri IPC.

## WaveLab acceptance, not performed here

1. Review the exact unmerged PR and Windows job; verify the unsigned artifact
   fingerprints without bypassing OS security. Use the 0.2 archive you already
   control, then follow [the local pairing launcher](../integrations/monday-local/README.md).
2. In **ThinkTank → Monday Local**, connect, select a listed model and send a
   short non-sensitive prompt. With memory off, try the synthetic PhiScientist
   proposal prompt. Validate the reply, approve only the reviewed fingerprint,
   and separately send its inert proposal back for review.
3. In **Personality Lab**, explicitly refresh eligible installed tags, leave
   uncertain mappings empty, and seal the plan. Exercise one synthetic scenario
   with private memory off, then its paired synthetic-memory condition. Confirm
   raw fingerprints, separate timing evidence and blind review on a fresh
   session before running the remaining repetitions. No goal needs new model
   downloads, fine-tuning or permission changes.

Out of scope: R1.5, repository automation, release/deployment, real model
scores without human ratings, and any claim of literal identity continuity.
