# UX-export-estimate-visible-and-ai-button
Agent: Claude
Result: partial

## Done
- Checkpoints 1 and 2 (commit e288113d): estimate chip in studio bars, gradient AI button, tests, qa:ui 1366x768@100 baselines.
- Help page docs/help/video/export-estimate-and-assistant.md with Music Studio AI-button shots (mirage/light/hc, 1440x900) via planning/app/checks/ux-estimate-ai-shots.mjs; copies in docs/help/video/images/estimate-ai-music-*.png. Harness run: `PASS Music bar rendered`, `{"pass":true}`. Home shots also taken in planning/app/shots/estimate-ai-home-*-1440x900.png.
- Checks (earlier session): `npm run typecheck` clean. `npm test`: tests 2944, pass 2943, fail 0, skipped 1. `npm run build`: built OK.

## Not done
- Video advanced and Combined shots (the estimate chip is only visible with an exportable project; Music fixture has none, so no chip appears in the Music shots).
- Not re-run: qa:ui after the LoginTiles lint fix.

## Follow-ups
Extend ux-estimate-ai-shots.mjs with a Video project fixture that shows the chip. Nothing else is queued (kept small).
