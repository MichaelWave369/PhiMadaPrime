# Office hours · Silicon Valley 1995 · 0.28.0

[Watch the 30-second tour](valley-office.mp4) · [Previous office and after-hours scenes](valley-after-hours.md)

## Where to look

In **Directory**, select **Silicon Valley 1995**. Change **Bay light** to see the bridge at dawn, day, sunset or night. The light selection lasts for the session and follows you into the Trust Gauntlet. On the floor, look for the ferry, the coffee pot, the radio meters, the tiny desk fans and two visitors along the carpet.

Select a worker to see the desk up close. Use **Simulated pose** to try a coffee break or a book, **Show portrait** for the full illustration, or **Stand team** back on the floor. The floor pauses behind a card. Pausing the preview affects only the card. Select a computer to inspect its project as before.

Choose the arcade or **Φ World**. The **Trust Gauntlet** has ten fictional stations. Choose one to see its name, role, energy, credits and last event on the large CRT. The poses follow the last allowed local plan in the displayed result. Rest shows a cup of coffee. An inactive agent leaves an empty chair and a dark computer. Station selection does not run a scenario, change permissions or bind a real profile. On narrow screens, scroll the desks sideways or use Tab.

In **Neighborhood**, the light and movement follow its own fictional clock, including replay. Choose **Play clock** to see the dog on the pavement, swaying trees and smoke above occupied homes. **Pause animation** on the floor and in the Gauntlet stops decorative motion. System reduced motion gives still illustrations throughout.

The tour has six five-second sections. Sunset leads into desk close-ups, the standing team, the Gauntlet, the morning neighborhood and the night shift. It uses the built frontend with simulated desktop services. Close-ups and the cast are arranged for the tour. The original instrumental *Bay Jam* plays only in the video.

## Scope and checks

Based on `ed22a149b7b159dce06e2d9332a26ace60f04b22` (#124). This pass covers office animation, the visual continuity of Φ World and cutout edges. No native command, task policy, world rule, save format or dependency change. The five original JPEGs remain untouched. To roll back the visuals, revert this change as a unit. No data migration is needed.

| Request | Implementation | Local checks |
| --- | --- | --- |
| Animate the main office | Joint timing, blinking, previews, fixtures, pets and bay in the team and Valley components | Check motion, four light settings, preview controls, person and computer targets and reduced motion |
| Bring the office look to Φ World | Shared marquee and workstations in the Gauntlet, bay lighting and movement in the neighborhood | Select by keyboard, compare two policies, check rest and vacancies, saved town isolation and clock pause |
| Remove cutout fringes | Twelve inset SVG contours in `office-silhouettes.mjs`, including internal openings, shared by full figures and local cuts | Sheet connectivity test plus viewport, garment, hair, headphone, limb and shoe probes |

Run `npm ci --ignore-scripts`, `npm test` and `npm run build`. With Playwright Chromium installed, run `node scripts/valley-office-smoke.mjs`. Repeat with the valley-scenes, valley, living-office, office-native-ui, neighborhood, director, research and voice smoke scripts. The browser tests use simulated desktop transport. The graphics checks reject unexpected network traffic or native commands.

The edge test works at original sheet resolution. It flood-fills the exterior paper within nine levels per colour channel, rasterizes each SVG outline and counts exterior pixels covered by more than half. The local Chromium run counted zero on all twelve. This check excludes enclosed pockets and antialiasing below half coverage. Inspect those visually against light and dark backgrounds.

## Independent Windows review

Use the [WaveLab procedure](working-office.md#independent-wavelab-acceptance). With an isolated profile, inspect all twelve pairs of seated and standing poses in WebView2 at 100%, 125% and 150% zoom. Check keyboard access, focus return, pause, reduced motion and two restarts. Check that the office opens read-only and the saved neighborhood stays independent. Inspect leg seams in motion and hair at the smallest sizes. Indoor walkers can still cross, and traffic still advances in clock steps. Installation, field acceptance and any release remain with the operator.
