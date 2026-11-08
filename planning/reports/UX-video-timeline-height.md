# UX-video-timeline-height
Agent: claude
Result: done

## What / why
3444c9c put the mixer drawer inside the timeline area, so the timeline shrank to a strip. Now:
- `AdvancedView.tsx`: when the drawer is open its height (14% of the window, 96-150 px) is added on top of the saved timeline height (`extra`), never written back to the layout. The splitter, presets and reset use the saved height without the extra.
- `styles.css`: drawer strips are a fixed compact 64 px card (name, dB, M, fader, meter); the drawer no longer scrolls; the timeline toolbar is `nowrap` and its hint shrinks with an ellipsis.
- `TimelineView.tsx`: toolbar is one row. Storyboard, Thumbnails, Jump (with its match status) and the Rows controls moved into one "More" popover (same handlers, nothing removed). Storyboard uses the shared `Button`.

## Evidence (1440x900, Mirage dark, drawer open)
- Top area ends at ~400 px (44%); timeline shows the filmstrip panel row, Music rows, Text rows (>= 5 rows); drawer ~100 px with 64 px strips. Side-by-side: planning/reports/fidelity/video-advanced.png (app: video-advanced-app.png).
- `npm run typecheck`: ok. `node --import ./test/ts-hooks.mjs --test test/ui/qaUi.test.ts`: 6 pass, 0 fail (after replacing a raw button by `Button`; the first full run failed only the raw-control allowlist: TimelineView 23 raw, allowed 22).
- Full `npm test` (before that fix): tests 2864, pass 2862, fail 1 (the qaUi allowlist, since fixed). Not re-run in full after the fix.
- `npm run build`: ok. Harness `ux-video-fidelity-shot.mjs`: PASS x7.

## Not done
- Manager sign-off in fidelity/SIGNOFF.md is the manager's. Preview canvas is small at 1440x900 with the drawer open (Fit 7%): board proportions were followed.
- Light / HC / 1366x768 shots were produced by the check but not reviewed.
