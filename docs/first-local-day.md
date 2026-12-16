# First local day · 0.32.0 · Windows x64

**Start with one desk in a disposable profile.** Leave project checkouts, dispatch and all twelve-desk runs for a separate decision. The web version can show the artwork. The installed app is required for this exercise.

## 1 · Identify the build

Keep the previous installer and a verified closed-app backup of both profile directories. Use the unsigned Windows ZIP from the reviewed pull request. Follow [the candidate checks](working-office.md#identify-the-candidate-independently), including the ZIP hash, the source tree and installer witness. The checker in the source tree requires the explicit paths shown there. Use the installer under `src-tauri\target\release\bundle\nsis`. Compare installed files with the witness’s **NSIS** hashes. The standalone executable may have a different hash.

Stop if the build identity differs, Windows reports an unexplained warning or recovery is uncertain. Keep all test files and results on the local machine. [Backup, rollback and independent review](WaveLab-acceptance.md) still apply.

## 2 · Look around offline

Leave external networking disconnected and allow local loopback. Start from the installed shortcut. Verify that Working Office is off. Leave the public catalog disconnected. At the default Silicon Valley office, **Fit** shows the whole floor. Switch to a percentage to inspect the workers. On narrow screens, open **Show … tools** for the active tab’s sidebar.

| Where | Look for |
| --- | --- |
| Directory, Signals, Coverage and Contracts | Twelve desks and the matching marquee. Pause, change light, open a worker and return. |
| Missions and RepoNerve | Planning board and patch panel. Local files are optional. |
| Φ World | Trust Gauntlet, Neighborhood, ΦFoundry and Director Mode. The world is simulated. |
| ThinkTank | Local Dream Desk and the room buttons. Model inventory can be empty when Ollama is offline. |
| Xi-Room | Offline receiver. No live room connection. |
| PhiStream | Simulated transfers and optional saved readings. Layer 01 on pass 2 reuses the default retained weights. |

## 3 · Preflight without generation

1. Turn on **Working Office** and open **Task inbox → First Breath**. Opening this screen never generates text. The original Mission prep route remains available.
2. If you already applied a [private roster](private-office.md), select **Check saved roster**. This checks all twelve saved fingerprints and replays matching First Breath history. It selects the first compatible untested desk. Choose any assigned desk to see its saved SHA-256 and selection basis. Resolve missing tags, changed digests and unsupported models in Auto-Assign Brain Models. A lock protects staffing edits and does not approve a test. A roster change invalidates an open preview.

   For manual selection, choose **Check local Ollama** (or **Choose a model manually** from the roster). Choose an installed local text model and **01 · Chief Architect** by desk number. The desk’s saved name can differ. Check the model name and digest. Keep enough room in the shared 64-request history. Never delete records to free a slot.
3. Choose **Preview desk test**. Preview checks the office session, job slot, history, selected model identity, Ollama completion support and RAM estimate. It queries local metadata without starting generation. An idle slot and free memory can change. GPU memory is informational.
4. Choose **Discard preview**. Confirm history and the task inbox are unchanged. Stop here if this visit is for inspection only.

## 4 · One separately approved test

With permission, preview again. Read the actual prompt and budget. Approve one request and choose **Run one live test** once. Desk 01 should return its unique `FB-…` marker, one space and `10`. Check the saved raw reply, matching job, normal stop and model digest in Dream Desk. A passing example establishes only that response.

Close and restart twice. Check that each launch begins with Working Office off. Reopen First Breath, select the same model and use **Check test history**. Look for exactly one added request and no new task. If the request was interrupted or the answer, digest or receipt differs, preserve the evidence and inspect before trying again. No automatic retries. [All nine field gates](working-office.md#independent-wavelab-acceptance) remain separate.

## Reproduce the checks

Use `npm ci --ignore-scripts`, `npm test` and `npm run build`. With Chromium available, run `node scripts/first-day-smoke.mjs` for navigation and art in three modes, then `node scripts/first-breath-smoke.mjs` and `node scripts/aptitude-smoke.mjs` for the desktop forms. The browser tests use simulated IPC.

Run `cargo test --locked --manifest-path src-tauri/Cargo.toml --no-default-features --lib first_breath` for the Rust checks. They use a temporary profile, synthetic capacity and an ephemeral HTTP listener on loopback. Tests cover a busy slot, low memory, unsupported models, a streamed reply, receipt recovery, Round Table staging, a truncated response and model identity drift. This does not measure WaveLab’s CPU, GPU, NPU or installed models.
