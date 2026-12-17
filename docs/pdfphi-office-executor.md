# PDFPhi Office Pilot 01: bounded repo test adapter

This is a Linux development adapter for the already-reviewed, test-only PDFPhi mission. It is **not registered with the native Office**, not a self-hosted runner and not a draft publisher. Reference test results and adapter execution are distinct from live Office dispatch.

The adapter reads exactly the pinned parent and candidate Git objects from a pre-staged, trusted local Git clone. It reconstructs the parent in a fresh disposable directory, applies only the pinned test file, and verifies every tracked file against the approved candidate tree. It executes fixed core, typecheck, build and browser steps. The original clone is not edited. It uses existing managed development tools and a separately provisioned, lock-matched dependency directory; it installs nothing. Logs and the one-file patch are bound to a terminal receipt. Inspection never executes a test. An existing reservation refuses rather than restarting.

## Lab usage

1. Provision the pinned candidate Git objects in a trusted local clone. Verify package integrity during a workspace-local `npm ci --ignore-scripts` into a separate dependency directory, using the exact lockfile. Never use production dependencies or a directory modifiable by others.
2. Check `python integrations/workforce/pdfphi_mission.py plan`. Pass its exact SHA-256 to `run --approve` with `--repo`, a canonical absolute `--root` named `pdfphi-p01-*` in private scratch, `--deps` pointing at the lock-matched node_modules directory, and exact existing `--node` and `--chromium` paths. Existing Poppler is required. The browser uses only synthetic documents and a loopback test server.
3. Reopen with `python integrations/workforce/pdfphi_mission.py inspect ABSOLUTE_ROOT`. Compare the receipt, step counts, patch and each log digest. Partial or altered output is held. No live repository or GitHub action is implied.

## Gates not closed

The reviewed executor is Linux-only. Windows process custody, protected toolchain custody, OS-level network and file isolation, explicit native Office admission and permission, and remote draft publication remain separate. A dependency lock match does not prove all installed dependency bytes. The child environment is restricted but not an OS sandbox; the pinned Playwright configuration itself starts a local server. Deadlines and output limits bound the subprocess steps, not arbitrary OS or storage hangs. A killed process or host loss can leave an incomplete directory; duplicate refusal applies to that directory, not across renamed copies or new reservations. Retain external fingerprints independently. No model-supplied commands, unreviewed checkouts, remote credentials, production changes, or automatic retries.

## Return to the Office without dispatch

Use the adapter's `pack ABSOLUTE_ROOT` command to produce a `.json` lab return and record the SHA-256 of that file separately. Open the desktop PDFPhi directory inspector, choose **Open repository missions**, and use **Verify returned lab evidence**. The preview validates the exact mission pin, patch, receipt and step logs; it reports imported evidence, not a native worker receipt, and saves nothing to the local Office ledger. Do not import files from an untrusted source. Checksums do not establish who ran the tests.

The UI deliberately has no **Run** or **Publish** action until a Windows executor and separate publisher are qualified. This integrates the return side of the flow only; it is not approval-to-execution automation. Public Pages exclude the feature.

Qualification: `npm test`; `npm run build`; `python -Werror -m unittest discover -s integrations/workforce -v`. For the built UI, pass `PDFPHI_PACKET` and `PDFPHI_PACKET_SHA256` from a known lab result to `node scripts/pdfphi-office-return-smoke.mjs`. The browser test emulates Tauri; it does not test the Windows desktop.

## Portable Office-to-Linux handoff

The PDFPhi desk's **Prepare PDFPhi Linux request** creates an inert JSON file for exactly this mission. It carries a 15-minute window, fixed repository, base, candidate and plan digest, and cannot select commands, request credentials, publish or choose a destination. A checksum authenticates bytes relative to a separately authorized pin; it does not identify who approved them. No Office permission is exported.

In the trusted Linux lab, independently confirm the owner's approval of the exact request SHA-256. Place the JSON in an agreed private staging area. Run `python integrations/workforce/pdfphi_handoff.py consume` with `--request FILE --approved-request-sha SHA`, `--trusted-parent EXISTING_PRIVATE_CANONICAL_DIRECTORY`, and the same `--repo --deps --node --chromium` arguments as the fixed executor. An unrecognized/expired/changed request is refused before creating a reservation. The fixed reservation inside the private parent refuses subsequent consumption even if a fresh request ID is used. Never switch to a new parent to retry the same authorized attempt. This is local reservation custody, not a shared global task scheduler.

`inspect --trusted-parent DIRECTORY` is read-only. `pack --trusted-parent DIRECTORY` emits the result file. Transfer the result only to the intended reviewer. The Office rechecks the result's request digest if its request preview is still open; without that preview it shows imported lab evidence only. No user credentials or public repo writes are needed or stored. The runner's private output may include machine paths; do not publish it by default.

No automatic transport or persistent service is part of this candidate. Neither end can reach the other without an explicitly chosen, separately scoped file-transfer path. Desktop download behavior and Windows-to-Linux transfer still require field acceptance. The lab end-to-end test uses the same request constructor and an isolated synthetic approval fixture, not an already-connected Windows Office.

An exact JSON return can also be pasted into the private Office view to avoid writing a packet file on the desktop. The final newline remains part of the checksum. The view does not persist pasted data. The paste path is not a networking API or a background transfer mechanism.
