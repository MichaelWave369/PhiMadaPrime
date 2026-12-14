# Director Mode · 0.12.0

Open **Φ World → Director Mode** and press **Play episode**. Select Sample for a full fictional day. The selected episode loops until paused or closed.

See [A day in Silicon Valley](valley-after-hours.md) for the updated 0.27.0 scenes. This earlier capture shows the original version.

![Sample conversation in Chromium fullscreen](director.jpg)

## What the camera sees

The camera takes a snapshot at opening. It reconstructs scheduled locations from the Neighborhood clock and home settings, and gives each recorded pub round a complete dialogue sequence. Auto rotates desks at scene changes. Follow keeps one resident in frame while conversation partners take turns. The city backdrop is illustrative. Day and night use simulated time.

The episode picker splits the last 24 simulated hours at midnight. This can produce partial days. With no valid save, only Sample is available. Sample runs on its own fixed world in memory. Reopen Director Mode to refresh history. Replay never advances the saved clock. Export saves the selected fictional cut as JSON, with no import or execution capability.

This version deliberately excludes private names, model replies, actual engineering events, task results and announcements. There is no approved public feed for them here. Recaps summarize the places shown and scripted table rounds. No model, native job or network request is required by the player.

## Independent WaveLab checks

Keep the [nine gates](working-office.md#independent-wavelab-acceptance) separate. Record UTC, hashes, display scaling, voice availability and observed results. Use a disposable test profile and disconnect networking.

1. Open Sample. Confirm the fiction label, episode title, silent start, subtitles and clock. Play fullscreen. Leave the pointer still for four seconds and verify the controls disappear. Move it or use Tab to recover controls. Exit fullscreen with the button or Escape.
2. Follow desk 12. Seek to the pub, check both sides of the conversation, pause, then replay. Check the recap and loop. Enable reduced motion and verify that camera panning stops.
3. Test ambience and voice separately. Only an English voice reported as local by the host is eligible. If unavailable, expect a notice and subtitles. Check silence on pause, backgrounding and navigation. Record audible playback separately from UI behavior. WebView2 audio, downloads and fullscreen still need native checks.
4. Advance Neighborhood through a pub round, note the clock and reopen Director Mode. Compare dialogue with the same desk and time. Export the Neighborhood episode, verify the fiction schema and absence of profile names or project content. Return to Neighborhood and restart. Verify unchanged clock, settings and history.
5. In a disposable browser fixture test a corrupt save. Expect a warning and Sample only. Verify the original bytes remain unchanged.

## Regression

Run npm test, npm run build and node scripts/director-smoke.mjs with Playwright Chromium. The smoke test rejects unexpected IPC and external requests, substitutes a remote-only speech inventory and exercises fullscreen, replay, timing, mobile layout, export and save isolation. This cannot qualify Windows audio or the installed app.
