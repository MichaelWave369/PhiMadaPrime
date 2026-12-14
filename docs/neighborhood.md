# Rung 05 · Persistent World

Open **Φ World → Neighborhood**. Select a home, then choose **Jump to next routine** and **Play clock**. Numbered vehicles travel for 15 fictional minutes. Select a shared stop to inspect occupants or arrivals. Choose a name to follow that worker. The office here is a destination. The separate Living Office room simulation still resets on exit.

See [A day in Silicon Valley](valley-after-hours.md) for the updated 0.27.0 scenes. This earlier capture shows the original version.

![Neighborhood in Chromium at 07:05](neighborhood.jpg)

## Clock and data

The neighborhood opens paused. It advances only while visible and playing or when you step forward. Speeds are simulated minutes per second. There is no offline catch-up. Changes to a commute or hobby immediately recompute the current routine, so a worker may relocate. Each day has seeded departure offsets. The commute preference shifts morning and afternoon by up to 30 minutes. Other schedule windows are fixed.

The local WebView key `phimada.fiction.neighborhood.v1` contains only a simulation minute, seed, baseline home preferences keyed by stable personnel IDs, schema version and timestamped preference changes. The UI reads existing profile names separately. Replay reconstructs up to 1,440 prior minutes without writing. Edits are limited to 96 per rolling day. Advancing time folds older edits into the checkpoint. The simulation never imports model state, messages, approval times or evidence. Clearing WebView data loses local neighborhood saves.

Use one window. Conflicting saves detected before writing and invalid saves cause a temporary preview. This check does not provide atomic multi-window locking. Preserve a closed-app backup before recovery. Do not clear unrelated profile data. Reset requires confirmation and replaces only the neighborhood.

## Independent WaveLab trial

Keep [all nine acceptance gates, backup and rollback requirements](working-office.md#independent-wavelab-acceptance). Use a disposable standard profile and synthetic project. Record candidate and installed hashes, UTC, before/after screenshots and state, expected and actual results. Leave unobserved gates untested.

1. Launch offline. Check read-only startup. Run a known Trust Gauntlet scenario and record the result. Inspect all twelve homes against Directory. Change one roof, hobby and commute. Verify other homes stay unchanged.
2. Follow early and late departures, lunch, return trips, evening outings and night lighting. Inspect shared stops for occupants and arrivals. Pause, hide the window and switch tabs. Confirm time remains paused after leaving the neighborhood.
3. Advance beyond 24 hours and scrub replay across a preference change within the last day. Exit replay and verify the original clock and preferences. Close and restart twice. Recheck the save, profiles, task history and read-only startup.
4. Cancel reset and compare the save. Confirm reset on the disposable profile only. Repeat the same seed and settings to compare routes. Check Trust Gauntlet parity, engineering timestamps and checkout hashes. No task, model, authority, transmission or project changes should occur from simulation controls.

## Engineering checkpoint

Base b727f7c2095319fda0749ee5cdb57334380cea51 · codex/persistent-world · [PR #103 and artifact evidence](https://github.com/MichaelWave369/PhiMadaPrime/pull/103). Local verification included 658 JavaScript passes, 102 Rust library passes with 10 ignored, production build and compiled Chromium checks in scripts/neighborhood-smoke.mjs. Native Windows qualification pending. Social relationships and conversation belong to Rung 06.
