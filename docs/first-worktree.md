# Operation First Worktree · 0.5.0

A desk can compare two versions of one file, keep a private Git snapshot and show the result again after restart. The operator supplies the checks and approves the exact plan. The original checkout is read only throughout this operation.

![Desk 08 showing a failed original and a passing proposal](first-worktree.jpg)

Chromium preview using synthetic desktop responses. Windows installation, dialogs, WebView and WaveLab acceptance remain untested.

## Try one offline change

1. Follow the [backup and candidate verification procedure](working-office.md#identify-the-candidate-independently) first. Use a disposable standard Windows profile, a trusted local test checkout and synthetic data. Record independent before hashes for the checkout, including the Git index, HEAD, branch refs, untracked files and an unrelated file. Keep the network isolated.
2. Enable **Working Office**, pick any of the twelve workers and **Save to inbox**. From a queued or active task choose **Compare source**, then **Choose local checkout**. Check the repository name and source HEAD independently. The Office reads a bounded set of working files, which can differ from committed bytes.
3. In a synthetic README containing `A blue test notebook.`, change only `blue` to `gold`. Choose **Preview changes**. Check the numbered diff, both SHA-256 values and line endings. Enter `gold` in **Must contain** and `blue` in **Must exclude**. These are case-sensitive literal substrings, one line each, at most 128 UTF-8 bytes. The exclusion is optional. For package.json the checker also parses each version and requires a JSON object.
4. Select **Review check plan**. Save the plan digest separately before approving. Check the desk, file and both versions. Tick the approval, choose **Confirm checks in Windows** and compare the native prompt, folder, proposal digest and plan digest. Decline on any discrepancy. No Git installation, model, virtual machine or network connection is required by this operation.
5. On approval, the desk saves both versions and compares each against the same checks. Expect **Proposal passed · original failed** in this example. **Both versions passed** means the checks cannot demonstrate an improvement. **Proposal failed** preserves a failed result for inspection. Passing literal checks establishes only those properties. The app never compiles the file or runs a project test suite.
6. Expand **Evidence**. Check your checkout hashes again. Restart twice, confirm read-only startup each time and re-enable Working Office. Choose **Recheck saved worktrees** inside the task, or in Project review for all tasks. This replays evidence without repeating an approval, model call or worktree creation. Incomplete and invalid entries appear across tasks because their identity cannot be trusted.

## What the desk can write

The desktop holds one pending plan in memory for up to ten minutes. The native service binds it to the current picker selection, local checkout path digest, inspected snapshot, task history, one allowed file, literal checks, content digests and fixed policy. It consumes that plan before asking Windows. The system rechecks the task and snapshot after confirmation under the Office session and inbox locks. Cancel, reselect, mode exit, expiry or drift require a fresh review.

A successful run uses one new directory under `%LOCALAPPDATA%\org.phi369.phimadaprime\worktrees-v1\<plan SHA-256>`. This is local plaintext. Use only material appropriate to store in your profile and keep evidence private. A single run contains the following files.

| Entry | Purpose |
| --- | --- |
| `manifest.json` | Exact plan, task and checkout fingerprints, limits and denied capabilities |
| `original.txt` | Exact original bytes of the selected file |
| `tree/.git` | Independent SHA-256 repository, detached synthetic baseline and original index |
| `tree/<selected file>` | Proposal as a single unstaged change |
| `receipt.json` | Approval time, plan digest, private baseline, observations and outcome. Written last after readback |

The private baseline represents only the selected working file. It has no link to the project's Git database or history. Its commit ID differs from the source HEAD. The app constructs Git objects directly, with no Git executable, hooks, project configuration, remotes, credentials or project commands. The repository name is a local folder assertion. The saved task label grants no new permissions. No model, fleet dispatch, source apply, commit to the project, push, merge or deployment is enabled. The existing operator-only document creation remains a separate flow.

The [source preview limits](working-office.md#operation-first-employee) apply. Native validation enforces 64 KiB per side, 4,096 split lines, consistent line endings and the eight fixed snapshot names. The worker checks a five-second budget between post-confirmation steps. A blocked filesystem operation can outlast that budget. The profile retains up to 32 runs including interruptions. There is no automated pruning, retry or repair. Preserve partial folders. Use a new disposable profile for additional trials at capacity.

## Independent WaveLab evidence

Keep [all nine gates and A–F workflows](working-office.md#independent-wavelab-acceptance) open until independently tested. Add these cases to C and F and gates 03, 05, 07, 08 and 09. Use fresh fixtures. Record UTC, operator, package hashes, exact observations and evidence digests outside the run directory.

- Decline the native prompt. Verify no new run and no checkout change. Change a check or draft and confirm the previous approval disappears. Reopen the picker or switch off and verify that a previous plan cannot run. Let another plan expire. Hold or archive a task. Change an inspected file or HEAD during a prompt in a separate synthetic checkout. Require refusal on drift. Never approve an unexpected prompt.
- Repeat the positive trial on a CRLF file. Try an unmet required phrase, a forbidden phrase still present, an already satisfied pair and malformed package.json. Verify each before and after result. Check that unrelated files, hooks and secrets are absent from the private tree.
- Close the disposable app during confirmation and inspect the profile after restarting. In copies only, remove a receipt, alter a proposed byte and add an unexpected file in separate trials. Require incomplete or invalid evidence. A corrupt run must never hide other valid runs or trigger a retry. Preserve the originals.
- Use the [independent Python reader](../integrations/workforce/verify_worktree.py) from the reviewed revision on a quiet local copy with the same digest folder name. It requires Python 3.10+ and uses only the standard library. Supply the plan hash you recorded before approval. Keep the resulting receipt hash separately and compare it on replay. Use a second operator and a different example for gate 09.

```powershell
$pin = Read-Host 'Plan SHA-256 retained before approval'
$run = Read-Host 'Full local path to the copied digest folder'
py -3 -B .\integrations\workforce\verify_worktree.py $run --plan $pin
Get-FileHash -Algorithm SHA256 -LiteralPath (Join-Path $run 'receipt.json')
```

A consistent result verifies local content against that pin. It cannot authenticate an operator, prove that the rest of the project is unchanged or detect deletion of an entire run. A discrepancy between parsers, a missing independent pin or an unavailable checker leaves the relevant verification unresolved. Keep project execution blocked pending separate isolation and authorization.

## Developer reproduction

On a disposable development machine, run the native fixture test with a new output directory. The fixture uses synthetic bytes and never reads a real project. Keep any external Git inspection on a disposable copy. Even ordinary Git clients may refresh the index and invalidate exact evidence.

```bash
set -eu
tmp=$(mktemp -d)
PHIMADA_EXPORT_TEST_WORKTREE="$tmp/runs" cargo test --locked --manifest-path src-tauri/Cargo.toml --no-default-features --lib private_crlf_snapshot_and_cold_replay
set -- "$tmp"/runs/*
test "$#" -eq 1
python3 -B integrations/workforce/verify_worktree.py "$1" --plan "$(basename "$1")"
export GIT_CONFIG_NOSYSTEM=1 GIT_CONFIG_GLOBAL=/dev/null GIT_OPTIONAL_LOCKS=0
git -C "$1/tree" fsck --strict --full
git -C "$1/tree" show HEAD:src/main.rs | cmp - "$1/original.txt"
git -C "$1/tree" status --porcelain=v1
git -C "$1/tree" diff --no-textconv --no-ext-diff
```

This developer smoke test uses the generated folder name for convenience. Field acceptance requires a separately recorded plan pin.
