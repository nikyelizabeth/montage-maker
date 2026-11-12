# FIX-video-bar-narrow-estimate-and-overflow
Agent: Claude
Result: done

## What / why
Owner rules: the export-estimate chip is always in studio bars; "AI" replaced "···". At 1280x800 the chip was gone and a "···" button sat after AI.
- `src/shared/headerLayout.ts`: estimate removed from the early give-way steps. Order now: Quick/Advanced switch, tabs compact/menu, AI, and the estimate only when width < `ESTIMATE_MIN_WIDTH` (1024). Tools already overflow from the right into More first. Removed the "tools wait" rule that pushed the estimate out for tools.
- `src/renderer/src/components/Header.tsx`: Quick bar estimate uses the short form below 1440 px; overflow button is now the text "More ▾" placed BEFORE the AI button (Quick bar and Advanced/Music Video bar); the Advanced bar's More no longer lists "Export estimate…" (duplicate of the visible chip) and is not drawn when empty.
- Touched modules: shared/headerLayout, renderer Header. Menu row, Music bar, commands untouched.

## Tests
- `node --import ./test/ts-hooks.mjs --test test/headerLayout.test.ts test/studioNav.test.ts test/toolbarModel.test.ts`: 30 pass, 0 fail (new test "the export estimate stays visible at every width >= 1024"; narrow test updated for the new order).
- `npm run typecheck`: clean. `npm run build`: ok.
- `npm test`: tests 3010, pass 3009, fail 0, skipped 1.
- Harness `planning/app/checks/fix-video-bar-narrow.mjs` (hw.ps1 check): 9/9 PASS, ALL PASS (estimate visible, "More ▾" before AI, no "···", nothing clipped; Video Quick+Advanced and Music Video Advanced at 1024x768, 1280x800, 1366x768).

## Shots (read: video-quick 1024x768 and 1280x800; rest probed, same layout)
planning/app/shots/fix-video-bar-{video-quick,video-advanced,combined-advanced}-{1024x768,1280x800,1366x768}.png.
| element | owner rule | app | status |
|---|---|---|---|
| estimate chip 1024/1280 Quick | visible, short | "Est. —" before Export | fixed |
| overflow | "More ▾" before AI | "More ▾" then AI | fixed |
| "···" button | none | none | fixed |
| clipping | none | none | ok |

## Notes
- Music Video bar has no Quick/Advanced tabs; only the Advanced state was shot for it (Quick/Advanced applies to Video).
- No baselines refreshed (qa:ui not run; the change touches the Video bar only, baselines for it may differ: manager to run the pr matrix if wanted).
- The Music bar has no More button in this code (nothing to match); it keeps AI after Search.

Follow-ups: none.
