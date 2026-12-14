# Living Office · 0.6.0

See [A day in Silicon Valley](valley-after-hours.md) for the 0.27.0 cast, close-ups and seated poses. The earlier pixel map below remains available under Foundry.

In Directory choose **Living Office** on either theme. Click a desk, sprite or vehicle to open its profile. To travel, select a worker and choose a destination below the map. Select **Main office** to return. The number on a vehicle or sprite matches the worker card. Rooms count reservations from departure. Arrows indicate travel. Seat buttons select occupants.

![Living Office with two simulated conference seats and a full private stall](living-office.jpg)

## Independent WaveLab checks

Preserve all [nine gates](working-office.md#independent-wavelab-acceptance) and the [backup and rollback procedure](WaveLab-acceptance.md). Begin in a disposable account with a synthetic project. Record build hashes, environment, pre/post state, screenshots and discrepancies. Leave unobserved gates untested.

1. Start offline in read-only mode. Confirm both themes retain their floor and worker cards. Open the map with the keyboard. Move each worker to a destination and home. Check corridor travel, numbered cars, pause/resume and reset. Enable break rotation and watch a return. No task, model, worktree or receipt should appear.
2. Reserve the bathroom twice with different workers. Expect one occupied door and a refusal. No interior animation is shown. Worker numbers and reservations remain visible. Fill four conference seats and check refusal of a fifth. Open Round Table explicitly. Verify no participant, turn or approval was created by navigation.
3. Visit Server room. Check no automatic polling. Start monitoring explicitly, compare displayed fields with the host and stop. Unavailable fields must stay unavailable.
4. In Working Office with synthetic tasks, compare the latest open update with the selected desk. Check gold for open, coral for held, mint for linked reply, violet for table and blue for review. Archive the last open task and check the light clears. Return to read only and check all lights disappear. Check that walking never changes the inbox.
5. Try 100–150% zoom, narrow windows and reduced motion. Expect instant travel under reduced motion. Exit the map and restart twice. The scene resets, profiles and saved tasks survive, and Working Office requires fresh consent. Stop and preserve evidence on any unexpected write.

## Scope and evidence

Movement is session-only. The supplied standing portraits remain on worker cards. The Foundry map uses directional pixel sprites. Hallway crossings can overlap. Conference seats are fictional. The existing Table owns all actual sessions. Lights reflect loaded inbox records, with no live inference or completion claim. Server monitoring is limited to existing telemetry. No persistent geography, new native commands, authorization changes or data migration.

Base 3cf5116e0b26f545ae20dbfa8b1ff5b2095b6d97 · branch codex/living-office · implementation 07df2ab857abdf874d1c893a84b1c1792d5cc3b2. See [PR #101](https://github.com/MichaelWave369/PhiMadaPrime/pull/101) for build identity, artifacts and follow-up evidence.

Linux checks at implementation time

- npm test — 651 passed, including every outbound and return route and 4,000 deterministic rotation steps.
- npm run build and node scripts/living-office-smoke.mjs — Chromium, simulated desktop transport, mobile width and restart.
- cargo test --locked --offline --manifest-path src-tauri/Cargo.toml --no-default-features --lib — 102 passed, 10 ignored.
- Trust Gauntlet comparisons against base across all modes and scenarios for ten days with seeds 1, 369, 1995 and 2026 — 32 identical outputs.

Native Windows acceptance remains untested. Next planned rung is human presence.
