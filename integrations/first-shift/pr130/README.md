# First local day · Windows kit for PR 130

Use the [Windows x64 ZIP](https://github.com/MichaelWave369/PhiMadaPrime/actions/runs/49505488304/artifacts/16862857022) from [this build](https://github.com/MichaelWave369/PhiMadaPrime/actions/runs/49505488304). GitHub requires sign-in. The artifact expires on December 29, 2026 at 09:23 UTC. The kit is specific to this unsigned candidate. The version label 0.30.1 also appears on earlier builds.

1. Open [the checklist source](PhiMadaPrime-PR130-WaveLab.html) on GitHub. Choose **Download raw file**, then open the downloaded HTML in Edge or Chrome. Its file checks run locally. Only the links need a connection.
2. Check the ZIP before extraction. Compare the installer witness and setup file, then follow the [backup and independent verification instructions](../../../docs/working-office.md#identify-the-candidate-independently). Stop on any mismatch. After installing in a disposable profile, compare the installed app and worker. The standalone executable differs from the app inside setup.
3. Follow [First local day](../../../docs/first-local-day.md). Keep projects closed. In Working Office, choose **Task inbox → First Breath**. Check the saved roster or select an installed text model manually. Preview one desk and discard the preview. Verify history and inbox counts did not change. Live generation requires separate approval.
4. Use **Save local results** before closing the checklist. Its JSON records checks and observations. It never grants field acceptance.

## Build identity

| Item | Expected value |
| --- | --- |
| ZIP SHA-256 | `f1ee117897e315cc7006ad6722e63ed3c5169ca50681ca4ef17b247fe91964ee` |
| PR head | `077fcee2c857c39adeb564f29321c779d19efabc` |
| Merged commit | `5d450be01bb470ff79bfcfdb764604b083e9988f` |
| Shared source tree | `afc193589abb0d087fb3934aed5a0fc147aded0e` |

For an optional offline comparison with Python 3.10 or newer, run the following from the kit folder with the original ZIP path. The script reads the ZIP and decompresses the pinned installer in memory. It checks the archive, witness, installer, standalone executable, embedded app, Foundry worker and synthetic mission receipt. It never runs Windows code.

```powershell
python -B .\verify_build.py "C:\path\to\PhiMadaPrime-Windows-x64-unsigned.zip"
```

## What was checked

- 738 JavaScript tests and 26 Chromium suites passed. The desktop UI used simulated native responses. All ten Command Tower views passed at eight widths in web, read-only desktop and Working Office modes.
- The expanded review opened 27 ThinkTank rooms and four Φ World views at five widths. A synthetic twelve-desk roster survived two reloads. All twelve previews were discarded without generation. Busy-slot and full-history cases stopped before approval.
- Native tests passed on Linux (121) and Windows (117). Each standard run skipped 11 opt-in cases. Five packaged cases also passed on Windows. The synthetic loopback test streamed a reply, recovered history and reopened a Round Table review.
- Installed WebView rendering, real local Ollama responses, hardware placement, persistence across cold starts and independent field acceptance still need Windows evidence.
