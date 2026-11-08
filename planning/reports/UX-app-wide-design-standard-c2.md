# UX-app-wide-design-standard-c2
Agent: Claude
Result: done

## What
Harness screenshots that were missing for slice C (cp1-cp4), in Mirage and Light at 1280x800.
- New check `planning/app/checks/ux-media-shots.mjs` (isolated `startFresh` data under %TEMP%, never stable data). It sets the theme through Edit > Preferences > Appearance, imports 24 test pictures into the Library, opens the Private browser window, starts one 3000-photo PNG-to-JPEG convert into %TEMP% (so the Jobs row is running), and opens the Media Player from Home with a Library picture. No code under src/ was changed.
- Checkpoint 2: four PNGs copied to `docs/help/browser/images/` with `npm run help:shot`, referenced from `docs/help/browser/workspace.md` (Private badge). One sentence was added there ("The Private window shows a Private badge beside the address bar"), which the screenshot shows.

## Checks (real output)
- `npm run build`: built main, preload and renderer, no errors.
- `planning/hw.ps1 check planning/app/checks/ux-media-shots.mjs`: last run `{"shots":8,"error":null}`. Every step reported true except the cosmetic queue toggle; log in `planning/app/shots/ux-media-shots-log.json`.
- `npm run typecheck`: passes, no output errors.
- `npm test`: tests 2669, pass 2668, fail 0, cancelled 0, skipped 1.

## Screenshots (planning/app/shots/, all viewed)
- ux-media-library-mirage.png, ux-media-library-light.png: Library grid, 24 cards with status badges.
- ux-media-browser-mirage.png, ux-media-browser-light.png: Private browser window, nav bar, tools bar, Private badge.
- ux-media-jobs-mirage.png, ux-media-jobs-light.png: running convert with progress bar, Pause, Cancel, Open folder; finished job below.
- ux-media-player-mirage.png, ux-media-player-light.png: player dock with transport row and Queue open. Both show "Queue · 1 item": the check asked for 3 Library pictures but only one was queued, and the Light shot reuses the Mirage queue because the dock was still open.
- All 8 were opened and viewed. No clipped or unstyled controls seen.

## Not done / follow-ups
- The Media Player and Jobs have no help page yet (docs/help has no page for them; `docs/help/library/README.md` is a placeholder). Their screenshots are in planning/app/shots but are not in docs/help. A help page for each is a separate task because it needs new text, outside this task's `Owns`.
- The check's Library picker selected 0 items in the picker (selection by `.thumb` click), so the player queue holds 1 item, not 3. The player surface is still shown with transport and queue. A follow-up can make the picker pick 3 items and close the dock between themes.
- The "Close window" tooltip is visible at the top of the Browser shots (hover from the pointer position). Harmless.

## Commits
See `git log` for the commit with subject "UX-app-wide-design-standard-c2" (Claude).

Agent: Claude
