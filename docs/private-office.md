# Working Office · private staffing and external offices

## Staff the desks

Open Task inbox → Auto-Assign Brain Models → Preview staffing. This reads installed tags, local completion metadata, desk profiles, Aptitude receipts and saved human scores. No model is loaded or tested. An unavailable metadata check excludes that tag. Each desk compares every distinct compatible pair with Aptitude history using Right Fit. The latest matching receipts must pass existing profile and fingerprint checks. A winner needs at least 6/8, a two-point lead and nonzero marks on all four criteria. Different qualifying winners leave the desk on hold. First Breath never votes.

Without a winner, the existing assignment stays in place. Provisional defaults opt into the displayed exact tag order. Desk 3 prefers DeepSeek R1, desks 4–10 prefer Qwen Coder, and all fall back to the same general list. These are untested preferences. Lock retains a desk’s current assignment. Unlock to override or unassign. A missing or changed saved pin must be explicitly replaced or removed before the roster can be saved.

Apply roster checks the preview again under a Web Lock. One local storage value holds all twelve assignments, locks and the preceding snapshot. Preview rollback reviews all twelve prior entries before restoring them. A failed storage replacement leaves the old value intact. Clearing desktop site data removes both versions. A desk brief opened in Dream Desk uses its exact saved tag and digest as a default. Sending remains a separate decision. Shift approvals and role settings are unchanged.

## Share a brief offline

With Working Office enabled, open ThinkTank → Mikey’s office. The four connected rooms show the same private Round Table records. The office prefix filters the list and makes no claim about who authored a reply. Save a short brief with its intended recipient, then preview it. Export writes a plaintext .roundreq through the existing file picker. The scope includes the objective, session and checkpoint, with no discussion excerpts. Deliver it manually.

A .roundreply file uses the existing portable format. Replace placeholders with the exported session ID and the SHA-256 of the exact request bytes.

```json
{
  "schema": "phimada.round.reply.v1",
  "sessionId": "<session UUID>",
  "requestSha256": "<64 lowercase hex digits>",
  "author": "Ori",
  "text": "I disagree with the denominator. Include rejected attempts.",
  "evidence": [],
  "authority": "NONE"
}
```

Obtain the reply file SHA-256 separately. Paste it into the card, preview the import and choose Import reply. The native ledger checks the file digest, request binding, schema and duplicate replies. Review the retained text and provenance as unsigned advice. Anyone can type an author name. No office has a live connection, a substitute model or permission to execute a brief.
