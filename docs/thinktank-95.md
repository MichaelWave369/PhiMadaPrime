# ThinkTank · Silicon Valley 1995 · 0.29.0

[Watch the 30-second tour](thinktank-95.mp4) · [Office hours](valley-office.md) · [Windows review](working-office.md#independent-wavelab-acceptance)

## Visit the studio

Open **ThinkTank** from the sidebar or the central console in Directory. The bay keeps its light when you move between the office, ThinkTank and the Trust Gauntlet. The neighborhood still has its own clock.

- On desktop, change **ThinkTank role** in **Dream Desk**. The typist and brass nameplate follow the selected role. The illustration has no effect on model selection.
- Choose **Round Table** for two pairs of readers over coffee. The scene is decorative. Check participant status in the session itself.
- Choose **Show fleet rooms** if necessary. In **ThinkTank** and **Ori Council**, pick a portrait to see the character at the desk. The web version starts with the four operators and has only the thirteen fleet rooms.
- Visit **PhiBots** for the seven mechanical role illustrations. They have no connection to live workers.
- Choose the center screen with a pointer, or use Tab and Enter. Switch between **Orrery**, **Ribbon** and **Ridgeline**. Escape returns focus to the room screen. The chosen pattern follows you between rooms for this visit.
- **Pause animation** stops the scene and projector. **Hide scene** makes space for work without closing the current room. System reduced motion gives a still frame. Finish or save your work before changing rooms.

The tour arranges the built frontend for a landscape screen and uses simulated desktop services. The instrumental *Window Seat* plays only in the video.

## Verification

Based on #125. The scene accepts room and role identifiers and display settings. No prompts, outputs, inventory or credentials feed the projector. All movement and meter readings are decorative. Existing native commands, permissions, profile keys and saved formats are unchanged. Reverting this update requires no data migration.

Run `npm ci --ignore-scripts`, `npm test`, and `npm run build`. With Playwright Chromium available, run `node scripts/thinktank-studio-smoke.mjs`. The script checks both entry points, all nine portraits, hidden and expanded room navigation, projector controls, keyboard focus, unsubmitted text, motion, room widths and desktop call isolation. Also run the office-native-ui, round-table, ori-desk, cognitive-foundry, research, voice, valley-office, valley-scenes, valley, living-office, neighborhood and director smoke scripts.

For independent Windows review, keep a draft open in Dream Desk while trying each lighting setting, opening the projector and hiding the scene. Check all ten local and thirteen fleet room labels and selected-room focus at 100%, 125% and 150% scaling. Check pause and system reduced motion, switch roles, and confirm that the same model, entered text and generation controls remain selected. No model generation is necessary. The desktop installer and WebView2 require independent verification.
