# Independent WaveLab kit for PR 94

The candidate is the unsigned installer from [Windows run 49008678745](https://github.com/MichaelWave369/PhiMadaPrime/actions/runs/49008678745), artifact 16632091774. Fetch that original artifact while available. The installer and its witness come from PR 94. A later CI build with a different head or checksum is a different candidate. Do not relabel an earlier or newer package.

Use [START-HERE.txt](START-HERE.txt) in the extracted kit. See the [nine acceptance gates](../../docs/WaveLab-acceptance.md). All gates start **NOT TESTED**. The separate [build ledger](build-94.json) records the original archive digest and successful jobs. The kit adds a local review worksheet and helpers. It does not modify the application or any Windows profile.

## Reassemble and verify

Use an LF checkout, Python 3.12 and a trusted 7-Zip CLI. Replace the local archive path as needed. These commands do not launch the app or the installer. The builder checks the exact artifact hash before parsing it. It verifies the embedded x64 app and worker, the separately built executables, the CI witness and the 32-bit installer bootstrap. It refuses to replace output. The smaller stored ZIP has fixed metadata, independent of the wall clock. Repeating with the same input bytes checks the packaging step only.

```sh
python -B integrations/sovereign-office/test_candidate.py
python -B integrations/sovereign-office/package_candidate.py original-actions.zip PhiMadaPrime-0.2.0-WaveLab.zip --seven 7z
node scripts/wavelab-review-smoke.mjs
```

The browser smoke test requires the repository's Playwright Chromium. It can also take the extracted kit directory and a separate directory with the verified setup, extracted app and worker as two positional arguments. The browser hashes bytes without invoking the files. In the field use actual installed files. Verify the outer ZIP independently first. The local page stores nothing automatically. Save the JSON before leaving. It intentionally distrusts previous file checks. No worksheet result or operator-provided evidence label is signed.

The optional installed-worker check uses Python 3.12 and an explicit Windows install directory. It verifies hashes, denies redirection, runs fixed public examples in the worker and records only hashes, elapsed times and a refusal result. Use a trusted, quiescent local installation. File checks cannot protect against concurrent changes by a privileged process. Never run this test in place of launching and reviewing the installed GUI.

The checker's lack of write access to the checkout is a design boundary. Human-approved Office project work remains limited to a static document proposal. No authorization or user data accompanies the kit.

## Finding the full ThinkTank in the 0.2.0 desktop

Select **ThinkTank** in the left sidebar. Choose **Show fleet rooms** at the top right, then the **ThinkTank** room above the main panel for Vessie, Gaia, BrainC and PocketBrain. The compact view opens Dream Desk and ten local tabs. Expanding the room list reveals thirteen more. The choice resets when ThinkTank remounts. Expanding does not load the public catalog. The native UI browser smoke test exercises the original room labels and operator overview with simulated IPC.

## Recovery copy

If only the smaller kit is needed, append `--recovery` and choose a new output filename. See [RECOVERY.txt](RECOVERY.txt) for restoring the installer locally. The helper refuses a different Actions artifact and never replaces an existing destination. The original download is subject to GitHub retention.

| Output | SHA-256 |
| --- | --- |
| PhiMadaPrime-0.2.0-WaveLab.zip | `719c287b00ced56219885508c81cef3645e7bfadf6876c25aa4df444b702c36e` |
| PhiMadaPrime-0.2.0-WaveLab-Recovery.zip | `9a9ee04f99ecb83e79225e44bbcc551cfe0ffcd2223ef726ff4e24d79b64b753` |
