# Autonomous Office · Rung 13 · Operation Right Fit

In Working Office open Task inbox → Mission prep → Open Aptitude. Check local Ollama, choose one installed model and open Right Fit. Choose a different model and select **Review twelve desks**. This refreshes local inventory, reads private history and checks the latest [Aptitude](aptitude.md) pairs. It does not generate responses, write assignments or start Project 001.

Each desk compares only the two selected fingerprints. A suggestion requires a score of at least six out of eight, a lead of two or more and at least one point on every criterion. These provisional thresholds discourage recommending a weak winner or one with a complete omission. They have no statistical validation. Timing never breaks a tie.

Missing tests, unscored pairs and uncertain records stay on hold. A new failed attempt supersedes an older success. Review strengths, gaps and receipt hashes, then decide independently. No selection is applied. The private snapshot includes names, fingerprints and human marks but omits answers. Scores are unsigned. Refresh after changes. A single prompt cannot establish general competence.

## Independent WaveLab checks

1. Follow [backup, verification and rollback](working-office.md) in a disposable account. Keep all nine gates open. Record inbox head, history count and personnel before testing. Do not launch a test or mission.
2. With two eligible models and no prior scores, verify twelve holds and no generation. If inventory is insufficient, record the blocker. Never install a model as part of this check.
3. For existing scored pairs, calculate the rule manually. Reverse model selection and confirm the same outcome. Check that a changed disposable profile blocks the old suggestion. Restore the profile. If no paired history exists, mark native positive cases untested.
4. Verify the private roster excludes answer text, history and inbox are unchanged and personnel remain as before. Return to read-only mode.
5. Separately run npm ci, npm test, npm run build and node scripts/aptitude-smoke.mjs with Playwright Chromium available. Synthetic browser coverage uses one scored desk and eleven missing pairs. Keep fixture evidence separate from native results.
