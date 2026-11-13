# FIX-UX-shared-curve-editor-b-review

Agent: claude-opus
Date: 2026-11-12
Result: done

Journey status: Music Studio automation editing — unchanged journey stages, now without clipped points or stray selection. No journey stage regressed (harness 24/24, full suite 0 fail).

## What and why
Fixes the medium items of planning/reports/UIREVIEW-UX-shared-curve-editor-b.md (#1/#2 clipped diamonds, #3 stray text selection) and the cheap low items (lane tooltip, units in point tooltips, selected-state evidence, 1366x768 shot, studio/hardware skin note). Lane look unchanged.

Touched modules (contracts respected: shared lane math stays DOM-free in src/shared/music; CurveLane keeps pointer/selection behaviour only):
- `src/shared/music/automationLane.ts`: `LANE_VALUE_INSET` (7 px) / `laneInset(height)` used by `valueToY` and `yToValue` (was a 2 px pad); `automationValueText(prop, v)` ("-12.0 dB", "L 100%", "C", "R 50%").
- `src/renderer/src/components/curve/CurveLane.tsx`: `CurvePoint.valueText`, `keepInside` prop (glyph nudge at the lane start), lane `title` "Double-click to add a point" only when `onAdd` exists, `onMouseDown` preventDefault (double-click, or any press not on a diamond button), selection cleared on double-click add.
- `src/renderer/src/components/music/AutomationLane.tsx`: passes `valueText` and `keepInside`.
- `src/renderer/src/styles.css`: `.kf-track { user-select: none }`.
- `test/arrangementView.test.ts`: inset values updated, short-lane inset, unit text test.
- `planning/app/checks/ux-curve-lane.mjs`: new assertions + 1366x768 shot + skin evidence.
- `docs/help/music/view-modes.md` + `docs/help/music/images/automation-lane.png` (real harness shot).
- `docs/MAP.md` regenerated.

## Codex decisions
- Time 0 (cp1): the sticky, opaque track header (`.arr-head`, z-index 3) sits right where a diamond at x=0 would overflow, so overflow would stay hidden; padding the whole arrangement would shift the ruler, playhead, clips and every drag/seek calculation. Chosen: only the diamond glyph of a point within 7 px of the lane start is nudged inside (by at most half its width). Curve line, time mapping, tooltip time, drag and box select keep the exact time. Safest bounded option.
- Inset shrinks to a quarter of the height in lanes under 28 px so short lanes keep a usable value range (AUTO_H is 40 → full 7 px).
- Mousedown preventDefault is skipped for single presses on diamond buttons so they keep their normal focus; the lane already focuses itself in `onTrackDown`.

## Difference table

| # | Item | Before | After | Status |
|---|------|--------|-------|--------|
| 1 | Pan +1 / −1 diamonds | Cut at lane top/bottom, half hit area outside | Whole, inside the lane in all 7 themes; harness: all 7 music diamonds' rects inside their lane | fixed |
| 2 | Time-0 diamonds (volume, pan) | Left half cut by lane edge | Whole (glyph nudged ≤7 px, time unchanged); drag of time-0 point works (0 → 1.25 s) | fixed |
| 3 | Stray "Audio" text selection | Blue selection in Audio 2 header, all themes | `getSelection().toString()` = "" after all gestures, at 1440x900 and 1366x768; no blue selection in any shot | fixed |
| 4 | Lane discoverability | No hint that double-click adds | Lane tooltip "Double-click to add a point" (only lanes that support add; video keyframe lane has none) | fixed |
| 5 | Diamond tooltip value | "-12.0", "1.0" | "-12.0 dB", "L 100%", "R 100%", "C" | fixed |
| 6 | Music selected state | Only on a clipped point | Selected pan +1 point shown whole (white/dark fill + glow) in all shots | fixed |
| 7 | 1366x768 shot | missing | `ux-curve-lane-music-mirage-1366x768.png` | fixed |
| 8 | Studio/hardware skins | Looked identical to mirage | Genuinely shared lane surfaces: computed colours differ only slightly (bg mirage rgb(15,17,21) / studio rgb(16,18,22) / hardware rgb(11,12,14); header 23,26,33 / 22,24,29 / 20,22,26); line and diamonds use the same accent rgb(255,79,154) in all three. The skin does apply. | evidence note |
| 9 | Line colour, track colour, volume resolution, lane header row | — | unchanged | not in scope (task) |

## Tests (verbatim counts)
- `npm run typecheck`: clean (no output from tsc).
- `node --import ./test/ts-hooks.mjs --test test/arrangementView.test.ts test/automationOps.test.ts test/automationClipboard.test.ts test/keyClipboard.test.ts test/keyframes.test.ts`: tests 33, pass 33, fail 0.
- `npm test`: tests 4068, pass 4065, fail 0, cancelled 0.
- `npm run build`: ok. `npm run docs:map:check` was stale → `npm run docs:map` regenerated (1 line).

## In-app check
`powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/ux-curve-lane.mjs` → **24/24 passed** (first run against a stale build showed the old behaviour; rebuilt and re-ran; one assertion fixed to read `data-tip`, because the app's tooltip layer moves `title` into `data-tip` after hover).
New assertions: every music diamond whole inside its lane (7), time-0 volume point drag, pan +1 drag, lane + unit tooltips, selected pan point, no text selection (1440x900 and 1366x768), skin computed colours.

Shots (read by me): `planning/app/shots/ux-curve-lane-music-{mirage,light,hc}-1440x900.png`, `ux-curve-lane-music-mirage-1366x768.png`. Compared with the reviewer's description of the previous shots (down-triangle at pan +1 x≈216 y≈440, sliver at x≈178 y≈471, half diamond at volume time 0, highlighted "Audio"): all four defects are gone; the rest of the lane (line, colours, labels) is unchanged. Note: the time-0 diamonds now sit 7 px right of the ruler's bar-1 tick (decision above).

## Follow-ups
- `planning/queue/3554eb1b-UIREVIEW-UX-shared-curve-editor-b-fix.md` (Opus re-review; review-loop cap: anything left goes to queue-hold).

## Deviations
- None from the task scope. The pre-existing dirty files in the worktree (planning/ files, shots, deleted queue files listed at session start) were not committed by me except the curve-lane shots this check rewrote.
