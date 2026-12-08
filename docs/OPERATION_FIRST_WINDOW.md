# Grand Roundtable R1.1 — First Window

Office base 570e0f6 (merged PR #80). Existing synthetic desk and native IPC
remain unchanged. First Window is deliberately a separate native Python/Tk
desktop companion in xi-vessel-bridge, launched manually from its reviewed
checkout. Office shows only synthetic launch instructions, never actual
ledger contents. No new IPC commands, process spawning, filesystem APIs,
network destinations, routing or application permissions are introduced.

Follow bridge docs/OPERATION_FIRST_WINDOW.md for synthetic qualification.
No key or live endpoint is necessary. Actual ledger viewing needs distinct
authorization and a stopped Observer; never paste private content into Office,
provider prompts, memory, GitHub, or diagnostics. This is process separation,
not a sandbox against privileged local users or screen capture.

The companion is not bundled into the Office installer in this revision.
