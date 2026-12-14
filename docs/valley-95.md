# Silicon Valley 1995 in motion · 0.26.0

Select **Directory → Office theme → Silicon Valley 1995**. Workers sit at their own stations and type in staggered rhythms. Choose a face to open the profile, or the CRT to inspect its project. Use **Stand team** to see all twelve original standing portraits and **Seat team** to bring everyone back to the keyboard. These buttons replace the whole floor's temporary poses. Individual cards still offer **Idle**, **Reading** and **Coffee break**. The directory pose lasts for the current visit.

## Follow a worker

- **Living Office** opens the nine-room map. The close-up tracks the selected worker. Send someone to the conference room, watch them sit, then choose **Main office**. Their screen goes dark while they are away. The small inbox lamp stays with the desk. A private break shows only the door. **Pause walks** also pauses typing. Choosing **Foundry** keeps the current route and uses the pixel map.
- **Φ World → Neighborhood** follows the selected resident. Select a stop to inspect it. At the default seed, two **+60 min** steps from a fresh 06:00 start show the office with all twelve residents. **Play clock** starts motion. The office here follows the fictional schedule independently of the session-only map. Arrivals do not take their seats early.
- **The Stack Overflow → Next pub night** shows six tables. When there is a recorded round tonight, the seating follows the latest round at or before the displayed time. Silent nights use adjacent seats without creating meetings. **Director Mode → Sample** includes close-ups of the workday and conversation. Use **Play episode** to animate the cut.
- The Trust Gauntlet borrows face art for its ten separate scenario agents. ΦFoundry shows a still illustration for the selected desk. These images carry no profile bindings or proof of execution.

Typing, screen text, seating and vehicle motion are fictional. No clicks on the artwork start a model, set task state or grant permissions. The existing inbox lamps are the only desk decorations tied to saved activity. Turn on system reduced motion for static poses and instant room travel.

## Implementation and verification

This visual update starts from `bb44965c359c221eb4e98918ba2f1c5458a62dd9` (#122). It reuses the five [original assets](first-civilization.md#architecture-and-asset-inventory) byte for byte. No new dependencies, save formats, native commands or simulation rules. Reverting the change restores the prior visuals without a data migration.

| Requested behavior | Implementation | Browser check |
| --- | --- | --- |
| Keep all twelve original identities | Sheet cuts in `office-team.jsx` and collars in `valley-cast.jsx` | Compare sheets and slots in both poses, open profiles and computers |
| Sit, type, look up and walk away | Joint animation in `valley.css`, reusable chair and CRT in `valley-desk.jsx`, room rendering in `valley-headquarters.jsx` | Observe independent hand transforms, out-and-back travel, unoccupied desk, privacy and reduced motion |
| Carry the art across Φ World | `valley-neighborhood.jsx`, `valley-venues.jsx`, `valley-cinema.jsx` and shared props | Check drivers, actual arrivals, six pairs against the replay seed, clock pause and playback controls |

Run `npm ci --ignore-scripts`, `npm test` and `npm run build`. With Playwright Chromium available, run `node scripts/valley-smoke.mjs` and the office-native-ui, living-office, neighborhood, director, research and voice smoke scripts in the same directory. The desktop transport in these tests is simulated. The graphics test refuses external requests and checks that no native command was called.

Windows checks remain independent. Use the [WaveLab procedure](working-office.md#independent-wavelab-acceptance) and a disposable local profile. Verify keyboard focus, WebView2 rendering at 100–150% DPI and zoom, character and hand alignment, paused and reduced motion, return to the correct desk, inbox light continuity, offline startup and two restarts. Walkers and cars may overlap on shared routes. No installer promotion or release is implied.
