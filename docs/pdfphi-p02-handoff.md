# PDFPhi P02: durable cold offline Word-to-PDF

The original P02 implementation in #168 pinned an unpushed lab checkout. It is historical evidence, not a runnable fallback. This replacement uses a separate `pdfphi-mailbox-v3` slot and request schema, leaving the old slots and P01 untouched. The Office stages inert files, never grants authority, launches a worker or opens a PR.

| Identity | Exact pin |
| --- | --- |
| PDFPhi parent | `093f14d89f3811ffad66fb1fbf54e821134917e4` |
| PDFPhi candidate | `57b433fb7369a4416b1c634f7a1e45afda6a85fd` |
| Candidate tree | `33820a97e7dd66cffbcb5bc007e02fa631177f67` |
| One-file patch SHA-256 | `58a91b67fc1e2375fd7c1556a3b890c5afedab402e4357252a562c7f502f5682` |
| Plan SHA-256 | `8b026a5509b83e18602a2bf9d4c26b7018d9e0a5840c783363069cfe808ef7be` |

Recover the candidate via [the test-only PDFPhi branch](https://github.com/MichaelWave369/PDFPhi/tree/relay/pdfphi-p02-cold-offline). Treat the branch name only as a discovery pointer: reject a different commit, parent, tree or patch. The runner source and pinned plan live alongside this document. Use `python3 integrations/workforce/pdfphi_handoff.py --pilot p02 plan` for the canonical plan and `--pilot p02 inspect` for the fixed reservation under the same trusted parent. Keep the checkout, tools and private reservation directory under trusted operator custody. An interrupted or existing reservation is held, never cleared to cause a rerun.

Engineering qualification used a disposable checkout, pinned Node dependencies, Chrome Headless Shell 151.0.7922.34 and Poppler. The first test revision failed because the reopened tab's `navigator.onLine` reported true; the replacement requires a same-origin uncached request to reach the local server before offline and fail after offline, while the app remains usable. It verifies both imported text and the added annotation in extracted PDF text. This is a closed-tab reopen, not a cold browser or device boot. Local document-import checks passed on desktop and Pixel 7 emulation. No private documents were used.

Before any live dispatch, verify the exact installed Windows candidate and runner tools; establish the private file handoff, tool custody and required host isolation independently. Require separate approval of the one fresh request digest. A request file is not a grant. The CLI trusts its operator and private reservation location; it is not itself a system-level egress or cross-host replay boundary. PR publication by the Office, automatic retries, merges and deployments are not in this pilot.
