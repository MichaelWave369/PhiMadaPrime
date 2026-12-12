# Working Office · 0.3.1 Windows x64 candidate

**Field decision held.** Start with synthetic data in a disposable standard Windows profile. Preserve the prior installer and verify a closed-app backup of both Office profile directories, exports and external ledgers before any upgrade. Never point this rehearsal at a production checkout. The existing application identifier and data formats stay in place.

## Use the office

1. Launch the installed app. Directory opens the illustrated office without contacting a model or loading the public catalog. Checkouts start read only. Local conversations, history, model tools and review are available in this state. Switch on **Working Office** under **Fleet Transmissions**. All ten local and thirteen fleet rooms appear. A manual Show/Hide fleet rooms preference can persist. Working access resets on restart.
2. Choose a person, set their display name and ThinkTank role, and save the profile on this device. Type a brief in Working Office and select **Open in Dream Desk**. You can also use the center console for ThinkTank, then choose its ThinkTank room to brief Vessie, Gaia, BrainC or PocketBrain directly. Check the editable prompt, role, context and installed model before sending. A role is a prompt choice. No model or worker starts from the switch.
3. After a normal stop choose **Draft project document** to stage the reply as editable, untrusted text. Alternatively start directly in **Project review**. Choosing the project never passes file contents to a model. Leave rooms only after preserving any unsaved drafts or citations you need.
4. Choose a trusted, quiet, fixed-drive checkout named exactly for the repository under `MichaelWave369`. Verify its identity independently. The reader uses its own `.git` directory with a detached or loose SHA-1 HEAD. It never reads remotes or credentials. Check the source pin, confirm the repository, open repository missions and expand the proposal form.
5. Use a fresh path such as `docs/office-brief.md` in an existing regular `docs` directory. Enter an objective, title and short plain body. Remove markup rejected by the verifier. Record, validate and inspect the exact manifest. Authorize the one bounded worker run only if correct. It produces the document in Office storage and cannot write to the checkout.
6. At **REVIEW READY**, inspect the diff and exact file text. If acceptable, tick the separate one-file approval and choose **Confirm file in Windows**. Independently compare the native prompt's full path and digest. Decline on any mismatch. A Yes permits one exclusive creation of those verified bytes. No overwrite, source edits, arbitrary commands, commits, network publication, background dispatch, merge or deployment. The public web app stays read only.

## The twelve desks

![Directory floor with twelve numbered agents](twelve-desk-office.jpg)

The preview uses the desktop interface in Chromium with synthetic desktop services. Check the installed WebView separately. The first two supplied character sheets occupy desks 01–06 from left to right. The other two sheets occupy desks 07–12. All five JPEGs are bundled unchanged. Each figure uses a separate SVG viewport. The central console opens ThinkTank. The arcade opens Φ World. On a narrow screen, scroll across the floor to see the remaining desks.

- Choose **Workers** or **Projects** below the room to relabel the plaques. A computer opens its project inspector if assigned. Search, floor changes and empty project slots leave every worker at the same numbered position. Local startup uses example projects. Load the public catalog only by explicit choice.
- Names default to Agent 01 through Agent 12. BrainC is the initial role. Saving a profile writes only a display name and role locally under a numbered key. Workers share the existing role options and local model picker. The app never sends the display name, the room or repository contents with a brief. Only the role and the operator's editable text are staged. The workflow grants no background execution or new repository access.
- Independent check for gates 01, 03, 05 and 07. With the network isolated, confirm that twelve distinct figures and the entire template load. Open every person with Enter and close with Escape. Check focus returns and every assigned computer opens the correct repository. Save a synthetic name and role on desk 08, filter the projects, switch floors where available, restart twice and verify the same worker settings. Confirm the early launch makes no model requests. Switch on Working Office, prepare a synthetic brief and verify its role and text before sending. Relaunch and verify the unsent brief and Working Office permission do not return. Visit all 23 ThinkTank rooms. The web catalog has no name editor or native execution controls.

## Identify the candidate independently

Use the **PhiMadaPrime-Windows-x64-unsigned** artifact from the reviewed PR's Windows run. Check the external SHA-256 of the ZIP before extraction, then compare its `windows-installer-witness.json` with GitHub's PR head, run, checkout tree and external installer hash. The PR merge checkout can have a different commit ID. Use the NSIS installer in `src-tauri\target\release\bundle\nsis`. The standalone executable can have different bytes. Stop on unexplained warnings or mismatches. Never bypass OS protections.

Use the reviewed [Check-WaveLab.ps1](../integrations/sovereign-office/Check-WaveLab.ps1) from this revision. Its default installer name belongs to the 0.2.0 kit. Supply both explicit paths as below. Keep the reports private. The script never launches setup. If blocked by local policy, manually compare SHA-256 and record the limitation.

```powershell
$archive = Read-Host 'Full path to the downloaded Actions ZIP'
Get-FileHash -Algorithm SHA256 -LiteralPath $archive
# After independent ZIP verification and extraction
$folder = Read-Host 'Extracted folder containing windows-installer-witness.json'
$head = Read-Host 'Reviewed 40-character pull request head'
$verify = @{
    Installer = Join-Path $folder 'src-tauri\target\release\bundle\nsis\PhiMadaPrime_0.3.1_x64-setup.exe'
    Witness = Join-Path $folder 'windows-installer-witness.json'
    ExpectedHead = $head
}
.\Check-WaveLab.ps1 @verify -Report .\working-preflight.json
# Only after interactive installation in the disposable profile
$installed = Read-Host 'Actual folder containing the installed app and worker'
.\Check-WaveLab.ps1 @verify -InstalledDirectory $installed -Report .\working-installed.json
```

## Independent WaveLab acceptance

Retain all [A–F procedures, backup, rollback and evidence rules](WaveLab-acceptance.md). Apply them to **0.3.1** using the explicit paths above for every checker invocation. Obtain the test data and verifier from this revision. Use a fresh evidence filename on every run. Keep the original read-only C test and add the following positive and negative tests. An independent operator records UTC, candidate and installed hashes, expected and observed behavior and evidence digest for each attempt. Allowed outcomes are **PASS**, **FAIL**, **BLOCKED**, **NOT TESTED**. A build or simulated interaction cannot promote a gate.

| Gate | WaveLab | Evidence required |
| --- | --- | --- |
| 01 Installation | NOT TESTED | Version 0.3.1, shortcut launch, installed payload and worker hashes, isolated upgrade, uninstall and rollback |
| 02 Local Inference | NOT TESTED | Two distinct compatible model digests through the installed GUI, normal stop and raw response |
| 03 Persistence | NOT TESTED | Existing history, settings, identities and event heads after two restarts. Checkout access resets both times |
| 04 Collaboration | NOT TESTED | Independent participant turns, referenced critique, human review and replay in Round Table |
| 05 Governance | NOT TESTED | Original refusals and the one-file procedure below. No unrelated changes or authority |
| 06 Hardware | NOT TESTED | Measured per-path execution or explicit unavailability, including accelerator limitations |
| 07 Offline Operation | NOT TESTED | External isolation with loopback available, local A–D and the new flow, no remote fallback |
| 08 Recovery | NOT TESTED | Interrupted inference and review, intact earlier evidence, no silent retry or duplicate creation |
| 09 Independent Verification | NOT TESTED | Second independent run of the same installed payload with fresh synthetic examples and reviewed evidence |

### Additional C and F tests

- Start with a clean disposable fixture, an existing tracked `docs/keep.md` and a known README. Independently record `git rev-parse HEAD`, `git status --porcelain=v1 --untracked-files=all` and file hashes. Leave the public catalog disconnected. Verify all rooms open and a brief does not submit itself. A partial model reply must have no draft handoff.
- Confirm read-only review cannot create the document. Toggle on, choose the checkout again, and review the pinned artifact. Switch off before approval. Verify creation disappears. Switching back requires another checkout selection and a fresh approval. Reopen the same review from repository missions if still valid.
- In separate trials refuse the native prompt, try an existing file, a redirected folder, a changed README, a changed HEAD, an expired review and a revoked review. Never overwrite a file for a test. Use independent fixtures for changed state. Each refusal must leave checkout bytes unchanged from immediately before the attempt. Never approve a mismatched prompt.
- For a valid fresh path confirm once. Compare `Get-FileHash -Algorithm SHA256 -LiteralPath .\docs\office-brief.md` with the UI and local receipt. The only new checkout entry should be that untracked file. Verify HEAD, index and all prior files separately. No network or Git operation is needed by the app. External test commands are the operator's responsibility.
- Review `office-create-<manifest digest>.intent.json` and the matching `.receipt.json` in the local Office profile. The intent records one file, the selected checkout fingerprint, reviewed digest, scope and expiry. The worker manifest still forbids repository writes. Do not upload private evidence. An intent without a receipt is unresolved. Preserve any partial file and inspect independently. Never delete a marker to replay.
- Terminate only the isolated test app during a pending prompt, restart twice, and verify no automatic retry, renewed approval or new file. Use a separate trial to check that replay cannot repeat a consumed creation. Record any unobserved interruption window as NOT TESTED.

### Limits

Only the bounded reader's HEAD and inspected file set are rechecked. This is not a full Git tree comparison. The trusted checkout must remain under the operator's control. The 15-minute mission window includes review. Each validation pass has a five-second budget checked before approval or creation. The document is at most 4,096 bytes, including a 3,700-byte plain body limit. Local durable intent precedes creation, and output is synced and read back before success. A crash can leave an incomplete file. No automatic repair or destructive cleanup occurs. The operator must keep the Windows profile private. Static document verification does not run the target project's test suite. Keep any unmet project execution requirement BLOCKED.
