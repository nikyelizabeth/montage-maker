# UX-combined-lane-heights-headers

Agent: Claude
Result: done

## What / why
Combined timeline gaps vs CombinedV5: squeezed video lanes and a second M S R row in song headers.
- `TimelineView.tsx`: in Combined (`linkAxis`) panel rows use `COMBINED_ROW_H = 34` (Main filmstrip visible), titles keep 22 px, group rows keep the 14 px `GROUP_HEADER_H` divider; no overlap with lane names.
- `styles.css`: `.combined-video` is a fixed 214 px (toolbar + overview + ruler ~100 px + lanes ~110 px) and scrolls beyond it; the song band gets the rest. Song headers (`.arrangement[data-linked]`) are one row: colour band, name + sub-line, M / S / R on the same line; dB and height button stay hidden.

## Tests
- `npm run typecheck`: ok
- `npm test` (before the 156 -> 214 px CSS tweak): tests 2869, pass 2868, fail 0
- `npm run build`: ok (rebuilt after the tweak)
- Harness `ux-combined-fidelity-shot.mjs`: all PASS (video pane 214 px, one ruler, mixer drawer).

## Evidence
planning/reports/fidelity/combined.png (app left, CombinedV5 right); app shot combined-fixture-app.png.

## Deviations
- Panel rows share one height (34 px); the canvas has no per-row heights, so B-roll is 34 not ~28.
- Height S/M/L does not resize the Combined video panel rows (fixed 34).
- Full npm test not re-run after the CSS-only 156 -> 214 px change (no test references it).
