# PDFPhi P02: one-approval relay

The live manual pilot used WaveLab's native P02 v3 mailbox, a separate Linux test runner and a returned receipt accepted after reopening the Office inspector. This candidate replaces the separate take/run/return steps on the Linux side with one explicitly approved invocation. It does not configure a transport between computers.

## Contract

- Reuse the existing P02 repo, parent, candidate, tree, patch, request and command pins. No model input is parsed as code or authority. Only the checked-in PDFPhi tests run and only on synthetic documents.
- The trusted operator must separately attest approval of the exact request digest. The request's 15-minute expiry applies to admission; recovery can only return existing terminal evidence.
- Require canonical, operator-owned directories with mode 0700, a fixed v3 mailbox basename, a separate runner reservation parent, a separate source checkout and exact Node, Chromium and Poppler binary hashes. This checks the tested executables, not all dynamic library identities or host isolation. Tool drift holds for requalification.
- Before launch, claim a no-overwrite local token and save the exact request. The runner retains its independent exclusive reservation. An unresolved claim stays held. Do not clear a claim, switch the trusted parent or create a second mailbox to retry the same request.
- Recheck request identity when returning the receipt, and atomically publish only the exact verified packet. A conflicting packet or changed request fails closed. A verified failed run returns its receipt as failed. The Office must still receive the separately recorded packet checksum and verify it.
- The relay is one-shot and the recovery entry point never runs tests. No listener, service, scheduled job, credentials, remote execution path, automatic PR, merge or deployment.

## Operator entry points

Run on the qualified Linux host with independently provisioned private file transport and a permanent per-pilot trusted parent. These are commands for that host, not actions available to a PDFPhi document or mailbox payload.

```sh
python3 -B integrations/workforce/pdfphi_p02_relay.py once \
  --mailbox /approved/transport/pdfphi-mailbox-v3 \
  --trusted-parent /approved/private/p02 \
  --approved-request-sha EXACT_APPROVED_REQUEST_SHA256 \
  --repo /approved/source/PDFPhi --node /approved/tools/node \
  --chromium /approved/tools/chrome-headless-shell
```

After an interrupted delivery, use `recover` with the same mailbox, trusted parent and digest, omitting source and tool arguments. Never use `once` as a retry. A claim without terminal evidence remains on hold.

## Qualification and continuation

The filesystem and recovery suites use synthetic endpoints. A cold-process check can compare a read-only replay of the prior manual pilot's sealed packet in scratch fixtures; the prior live mailbox and its consumed approval remain untouched. This qualifies the relay logic, not a live transport.

For field use, authorize and independently verify a narrowly provisioned transport that only carries the v3 request and return, preserves atomic no-overwrite publication, excludes private Office records, and cannot provide command execution or approval. Mount semantics, service identity, cross-host replay controls and host network/resource isolation remain separate gates. Same-user folders alone are not a security boundary. On new machines, recheck tool custody and the transport before asking for one new, exact request approval. The first field run stops at verified Office review evidence.
