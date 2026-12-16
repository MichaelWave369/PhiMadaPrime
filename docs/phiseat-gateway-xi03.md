# ΦSeat Gateway XI03 · Formation Board

Candidate based on Operation Confluence v0.1 draft (SHA-256 `e9b80134f3eb36697b18e33e8ec4350d47bcfdebbfd03b2c9eca166e8d2a0359`) and the verified XI02 merge `4981bed5cd3bc7e79b8c7da9ff64d0f23c403c37`. The Formation Board makes a review plan, not an assignment or a request to a model.

## Walkthrough

Windows desktop → **Working Office → Xi-Room → Addressed Seat · synthetic rehearsal → Run synthetic address review → Formation Board · planning only**. Read the planning roster, select a matched synthetic source row, pick a mode, then preview and explicitly seal. Select **Read saved formations** after reopening to inspect historical plans. Unavailable participants remain visible with reasons. No dispatch or remote acknowledgment.

| Mode | Rule |
|---|---|
| Observer | Zero participants |
| Individual | One human or local desk whose exact saved tag and digest match observed metadata |
| Selected team | At least two explicit distinct identities, including unavailable picks without substitution |
| Executive | One or more explicitly selected named offices; Mikey is human-only and Relay, Ori and Astra are external/not connected |
| Full office | Twelve ordered desk identities and all four office identities, including unavailable or disconnected entries |

## Evidence and limits

The source is rebuilt from the pinned XI02 fixture. The plan binds the exact source fingerprint and review digest, roster revision, twelve profile fingerprints, optional saved model names/digests, and ordered selection. An explicit observation reads the existing local Ollama tag listing only; it reports missing, changed or unavailable metadata without selecting an alternative. This does not probe completion, load a model, measure capacity, qualify a runtime, prove model bytes or confirm an external connection. No model instructions or real message bodies enter the Formation Board.

Seal rechecks current profile and roster bytes, current advertised model pins and the expected local history. A separate Work Office-only browser-profile key holds at most 16 hash-linked immutable plans, with Web Locks around XI03 writers and a single storage replacement. This is a bounded local review record, not the XI01 native inbox ledger, proof of OS-level write custody, a rollback witness, or authentication. Corrupt or duplicate records are not replaced. A WebView reset can erase local state. Replaying a saved plan never refreshes availability or restores authority. No import/export, private Observer traffic, network outside the existing loopback tag read, holder impersonation, live bridge or application release.

Node tests cover the modes, same-model desks, unavailable offices, stale roster/profile/pin, malformed evidence, interrupted storage and cold replay. Chromium tests the actual built entry point with mock Tauri metadata. The public Pages bundle excludes the board and schema. Windows WebView and actual inventory remain separate field checks. XI04 is not implemented.
