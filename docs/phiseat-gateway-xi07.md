# ΦSeat Gateway XI07 — First Approved Reply (offline rehearsal)

This rung retains a **synthetic fixture packet for local review only**. It is not a First Arrival intent, approved send, integration, server receipt or delivery. It cannot be sent from Office. No bridge import is assumed or implemented.

## Test procedure

1. In native Working Office → XI Room → Addressed Seat, run the pinned synthetic fixture and seal a supported XI03 formation.
2. In XI05, save operator notes (include dissent and leave a slot missing), compose a synthetic draft, and record an exact **Retain for local review** decision. A returned, unreviewed or stale candidate is ineligible.
3. In First Approved Reply, read offline reply evidence, choose the reviewed formation and preview the packet. Compare the literal text, synthetic reply target, and exact draft/review/source/contribution pins. Inspect the partial coverage and dissent. Explicitly retain the packet **for offline review only**. No call to the bridge should occur.
4. Reload; check that the same packet and receipt are retained. Revise a cited note in XI05. The old packet is now historical only and cannot be retained again with old evidence. Turn Working Office off and confirm that all controls are absent.

## Shape and custody

The bridge reference at xi-vessel-bridge revision 3aa974c57747c4d964fe3cf71197f149e0fcaa40 defines First Arrival's offline intent and First Passage's three payload fields. XI07 only rehearses those fields inside its own distinct, tagged **shape_only** object: original literal text, positive safe-integer fixture source ID, and stable locally derived request ID. There is no real address, endpoint, method, credential, expiry grant or retry action. The ID does not attest server idempotency. Do not extract this shape and submit it to any API.

The versioned packet contains the source, formation, exact XI05 candidate and operator review hashes, contribution refs, dissent and missing slots. Raw supporting notes and profiles are not embedded. Retaining the packet adds a checksum-chained local receipt; one write under an exclusive lock requires unchanged exact store snapshots. 16 receipts, 256 KiB total, 16 KiB per packet, and 4,096 UTF-8 bytes of literal candidate text; no eviction. Hashes check consistency, not operator authentication or independent custody if local storage is rewritten and resealed. Browser profile deletion can remove evidence. The UI has no clipboard/export or external handoff action.

For independent synthetic replay with separately provided canonical local copies: run **node scripts/verify-xi-offline-reply.mjs PACKET PIN XI03-PLANS XI05-EVENTS**. PIN is the independently obtained packet seal over the schema and canonical body, not a raw file digest. The verifier requires exact canonical JSON (no trailing newline), validates the pinned XI02 source and the XI03/XI05 histories, and reconstructs the candidate at the exact review event. It prints only pin, freshness and no-authority status. Current means current relative to the histories supplied, not a fresher external observation. Do not disclose actual local histories; this procedure is for deliberately generated synthetic copies. This does not qualify the actual bridge's verifier or runtime.

Production remains GET-only within its existing scope. Live activation still requires a verified bilateral identity/recipient contract and write window, independent bridge review and qualification, exact separate single-use human approval, and explicit handling of unknown outcomes without retry. No partner contact, real message, inference, repository deployment or rollout was performed. Windows WebView2 field acceptance remains separate from fixture Chromium.
