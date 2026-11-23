# FIX-mixer-docked-output-row-and-1366-tools

Agent: Claude
Result: done

## What / why
UIREVIEW-FIX-mixer-owner-pass D1-D3. Touched: `src/renderer/src/components/music/mixer.css` only (appended block), plus new check `planning/app/checks/mixer-docked-out-row.mjs`.
- D1 (strip foot clipped): strips are `overflow:hidden` and were stretched to the board height, so the output row ("Master" / "-> bus") was cut when the board was shorter than the strip. Strips now get `min-height: min-content`; docked Tools is capped lower (`min(26vh,240px)`, body `min(20vh,190px)`) so the board has the room.
- D2 (1366x768): in `max-height: 820px` the Mix page uses a 44px fader minimum, 2px strip gap and no extra row padding, so the strips and the LUFS "Measure" button end above the fold. The page still scrolls to reach the Tools area (not sticky: Tools is `overflow:hidden`, so a sticky header would not pin to the page).
- D3 (floating panel): 980px wide x 600px tall (clamped to the window); Monitoring and Mastering span 2 columns so Meters sits beside Monitoring; Solo mode (In place / AFL / PFL) and Meters are visible on open.

## Measured (check output, rect px)
| size | before | after |
|---|---|---|
| 1920 docked, out row bottom vs strip bottom | 671 vs 644 (7/7 clipped) | 687 vs 694 (0 clipped) |
| 1366 docked, strip bottom vs fold (~676) | 698 (below fold) | 661; LUFS Measure 634-658 |
| float Solo "PFL" inside panel | 606-639 vs panel bottom 628 (cut) | 337-370 vs 708 (1920); 306-339 vs 677 (1366) |

## Checks
- `npm run typecheck`: clean.
- `node --import ./test/ts-hooks.mjs --test test/ui/qaUi.test.ts test/shortcutSnapshot.test.ts test/automation*.test.ts test/uiSecurity*.test.ts`: tests 113, pass 113, fail 0.
- Full `npm test` (CSS change rule): tests 7265, pass 7253, fail 0.
- `npm run build`: ok.
- Harness: `planning/hw.ps1 check planning/app/checks/mixer-docked-out-row.mjs` (outClipped 0 in docked and floating at both sizes).

## Shots (planning/app/shots/)
`mixer-outrow-docked-{mirage,light,hc}-{1920x1080,1366x768}.png`, `mixer-outrow-float-{mirage,light,hc}-{1920x1080,1366x768}.png`. Read: docked Mirage 1366 (before/after), docked Light 1366, float Mirage 1920, float HC 1366. Out row "Master" visible on every strip; Solo mode and Meters visible in the float; focus/contrast fine in Light and HC.

## Not done / deviations
- At 1366x768 the Tools header is still below the fold (top 713 vs fold 676); it is reached by scrolling the Mix page and the Add row peeks at the fold edge. Fitting it too would need hiding strip content (not allowed) or a Mixer V3 layout.
- D4/D5 stay accepted (Mixer V3). No UIREVIEW queued (review-loop cap).
- Unreviewed shots: Light/HC at 1920 and the remaining float shots were taken but not individually opened; same CSS as the opened ones.
