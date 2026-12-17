# PDFPhi: private single-request mailbox candidate

The installed #155 proved a Relay-carried round trip. This candidate adds a file
transport, not a network service, new trust relationship, or executor. The
web build contains none of these controls. There are no new dependencies.

## Provisioning gate (not part of the build)

An operator must provision the fixed `pdfphi-mailbox-v1` subdirectory in the
Office's app-local data directory on a fixed Windows drive. Agent runtimes
must not have general access to that app directory. Share or mirror only this
mailbox through a separately approved private transport. The Linux side must
provide stable canonical paths, regular files, hard links without overwrite,
and working file/directory sync. Reparse points and mapped-drive selections
are refused on Windows. A same-user folder is not a security boundary against
software already running as that user. Do not expose it publicly or treat a
mirror as proof of runner authenticity. Mount identity, ACLs, race/rollback,
delivery timing and the real Windows binary are field gates.

## One request

1. In PDFPhi's Governed Workforce desk, prepare one request and place it in the
   private mailbox. This atomically sets `request.json`, never overwriting a
   different packet. No job is authorized by this write.
2. On the trusted Linux side, verify the exact request SHA-256 independently
   with the human owner. Run `pdfphi_mailbox.py take --mailbox <mount> --trusted-parent <private-directory> --approved-request-sha <digest>`.
   The private runner directory must be distinct and mode 0700. This stages
   `mailbox-request.json` only. No work runs and no authority is stored.
3. Use the existing `pdfphi_handoff.py consume` with that exact staged file and
   separately approved digest. It keeps all existing source, plan, deadline
   and one-use reservation checks. An expired request or used reservation
   does not run. Preserve failures; no auto-retry.
4. Run `pdfphi_mailbox.py put` with the same arguments after a terminal
   receipt. It reads and verifies the runner evidence and links the packet
   `return.json` into the mailbox without replacing another job's bytes.
   Record its reported packet SHA-256 separately from the mailbox.
5. In Office, supply the separate packet SHA and select **Check private
   mailbox receipt**. After app restart, **Recover private mailbox request**
   restores review context only. Verification binds the returned receipt
   to the exact request, validates the four step receipts and patch, and
   does not claim cryptographic identity or grant execution authority.
   The existing paste/file path remains available.

This pilot is single slot with no watcher, auto-retry, delete/reset control,
or PR publisher. Archive the slot as an operator only after preserving both
packet digests, terminal evidence and the consumed reservation. Do not remove
staging files or recycle slots while a writer or transfer is active.

## Evidence and pending gates

Run the Python mailbox and handoff tests and the built Desktop Chromium smoke
with an exact retained request and matching result. The Chromium smoke mocks
only Tauri IPC; it does not qualify Windows file I/O. Transport replay of a
retained run does not start another mission. Native Windows compile,
permissions/identity checks, filesystem semantics, and a one-request acceptance
using actual private transport require separate field qualification.
