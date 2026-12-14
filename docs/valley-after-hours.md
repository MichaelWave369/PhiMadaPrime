# A day in Silicon Valley · 0.27.0

For a quick tour, open **Φ World → Director Mode**, select **Sample** and choose **Follow desk 1**. Pick the **21:30 · Home** event and press **Play episode**. Try desks 2 and 3 for the reading nook and the garden. Changing cameras returns to the opening shot. Sample is independent of the saved town.

## Explore the scenes

- **Directory → Silicon Valley 1995** has twelve different CRT displays. Open a worker card and change **Simulated pose** to **Reading** or **Coffee break**. You can still open a project through the CRT. **Pause animation** freezes the artwork, including the console and arcade. The wall clock is decorative.
- **Living Office** follows the chosen worker. On wide displays, choose **Expand scene** for a closer look. Walk from your desk to the conference table, take a break, visit the garage or look out over the bay from the patio. The view tracks the map on foot and shows only the door for private breaks. Pause walks to freeze motion. Foundry keeps its pixel map.
- **Φ World → Neighborhood** shows a resident's studio, drive or desk below the map and any open venue. Select a house to follow someone. Start **Play clock** for motion. In a fresh town, **Jump to next routine** from breakfast starts that person's commute. The red convertible is an illustration of the selected trip. Numbered markers show the other travelers as well.
- **Records**, **Books** and **Garden** decorate the same home differently. Change **Hobby** in the neighborhood to customize a resident. As before, this edits the local fictional world and can affect its evening schedule. The replay uses the setting at the displayed minute. After 22:00 the room is quiet. At the pub, the guests keep their existing table assignments.

Motion follows the view's pause control. System reduced motion gives still poses, and map moves remain instant. Neighborhood and Living Office still use separate clocks. Room props, audio meters and typing are decorative. Only the existing desk lamps show inbox activity. These illustrations cannot start a model, edit a task or grant access.

## Implementation and checks

This continues [the first graphics pass](valley-95.md) from [#123](https://github.com/MichaelWave369/PhiMadaPrime/pull/123), commit `ebbf6b67aac9235e04f2542f280af355bba7a055`. The original five images, native commands, schedule rules, episode exports, save formats and dependencies stay unchanged. Reverting this graphics change restores the prior views without migrating data.

| User-visible change | Code | Verification |
| --- | --- | --- |
| V1 · Individual displays, active hands and console | `valley-screens.jsx`, `valley-hands.jsx`, `valley-cast.jsx`, `valley.css` | Change poses, observe wrist and page transforms, pause the whole floor and open a project |
| V2 · Room and home close-ups | `valley-studio.jsx`, `valley-rooms.jsx` | Visit each room, check privacy, switch hobbies, rewind and compare Sample |
| V3 · Bay lighting and moving traffic | `valley-drive.jsx`, `valley-traffic.mjs` | Check car wheels, horizon, visible plates and unchanged route data |

Run `npm ci --ignore-scripts`, `npm test` and `npm run build`. With Playwright Chromium installed, run `node scripts/valley-scenes-smoke.mjs` and `node scripts/valley-smoke.mjs`. The related browser checks are `living-office`, `neighborhood`, `director`, `office-native-ui`, `research` and `voice` in the same scripts directory. These checks run against the built frontend with synthetic desktop services. The traffic tests cover every minute from 06:00 through 22:00 at three seeds, early and late commutes, and simultaneous departures.

### Independent WaveLab review

Use the [Windows procedure](working-office.md#independent-wavelab-acceptance). Check an isolated profile at 100%, 125% and 150% zoom, including keyboard controls, focus, pause, small widths, WebView2 animation and two restarts. Save a copy of the old installer and closed-app data before testing. Windows field acceptance and release remain human decisions.

Traffic markers use nearby space in both lanes at crowded stops. They are approximate locations and move in clock steps. Indoor walkers can still cross. The changing scene is a view of a selected worker, so other people at the same stop are visible in the overview. No new soundtrack or live hardware readings are attached to these animations.
