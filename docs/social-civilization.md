# Rung 06 · Social Civilization

Choose **Φ World → Neighborhood → The Stack Overflow**. Scroll below the map and choose **Next pub night**. Each click moves the entire neighborhood to the next available 19:15 sitting and pauses there. Click a relationship to see the other resident’s perspective.

![The Stack Overflow in Chromium with sample profiles](pub.jpg)

Residents leave their evening outings at 19:00, arrive at 19:15 and leave at 20:30. Choose zero to three nightly rounds at 19:15, 19:40 and 20:05. Silent residents still visit. Each round seats six pairs. Seating rotates every other night. A pair becomes acquaintances after one meeting, regulars after two, and friends after three in a rolling seven-day window.

Choose Builder, Analyst, Storyteller or Dreamer per resident. The humor level and word limit apply to future rounds across all tables. The scripted lines may repeat. Each exchange is limited to 32, 64 or 96 words. Inference budget is fixed at zero. No model integration, actual work summaries or live chat.

## Local memory

The optional versioned club section in the existing fictional neighborhood save stores a start time, preferences and up to 24 round snapshots. It stores no spoken text, names, tasks or credentials. Pairings and lines are reconstructed from simulated timestamps, settings and seed. Current names come from desk profiles for display only. No relationship affects engineering decisions or permissions.

The extra eighth day supports yesterday’s replay. Older records expire automatically. Export saves the selected desk’s visible meetings with desk numbers and fictional lines. Forget removes all residents’ meeting history including replay, retaining settings and homes. Existing exports remain separate. Reset neighborhood also clears social preferences. Existing 0.8.0 saves start with no backfilled meetings. Back up closed-app data before upgrade. Older app versions can discard the new section if they save.

## Independent WaveLab acceptance

Retain [all nine gates and backup rules](working-office.md#independent-wavelab-acceptance). Use a disposable profile with synthetic data. Record UTC, hashes, expected and observed results and evidence for each check.

1. Load a copy of a 0.8.0 neighborhood. Verify seed, clock, residences and profile names. No historical pub conversations should appear.
2. With no model running, select two rounds, set humor to Infinite Stinkerer and jump three nights. Confirm twelve arrivals, mutual dialogue and a friendship. Test each voice, switch humor off and verify only future lines change. Check the 32-word limit. Set silent and confirm no new meetings.
3. Restart twice. Compare saved meetings, replay yesterday and exit without changing the present. Inspect an export for desk numbers, fictional lines and no display names. Test the actual WebView download path. Cancel forgetting, then confirm it on the disposable copy. Verify the homes and engineering ledgers remain intact.
4. Compare a fixed Trust Gauntlet run, authorization state and checkout hashes before and after. Stop on unexpected calls, writes or data loss.

## Checkpoint

Base e587286469208fe97ada9f3df50075eccd5d57e9 · codex/social-civilization · [PR #104 and build evidence](https://github.com/MichaelWave369/PhiMadaPrime/pull/104). Local checks included 662 JavaScript passes, Rust library 102 passes with 10 ignored, production build, Chromium replay and export, and 32 identical Trust Gauntlet comparisons. Native Windows acceptance pending.
