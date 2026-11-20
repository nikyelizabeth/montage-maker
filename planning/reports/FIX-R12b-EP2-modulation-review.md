# FIX-R12b-EP2-modulation-review — Modulation dialog layout fixes

Agent: claude-opus
Result: done

## Journey status
Music studio › Mixer › Modulation: open, add, set up LFO / Envelope / Step sequence / MIDI source, assign targets, set depth, remove, close — works at 1366x768 and 1440x900 with mouse and keyboard. The Step-sequence and Envelope journeys are now usable without effort (no collisions, no sideways scroll). Export still follows the modulator (mixer-modulation passAll, ±8.4 dB square LFO, off = baseline).

## What / why (touched modules)
- `src/renderer/src/components/music/modulation.css` — one slider convention inside the dialog: label above (like the shared Select), bar full width, value right beside its own bar (local grid override of the shared `.ui-slider`, same approach as `fx/spaceDesigner.css`; no shared component change). Grid children `min-width: 0`, steps grid `minmax(min(112px,100%),1fr)`, `.mod-list` `overflow-x: hidden` (content now fits; the harness still measures `scrollWidth`). Target row: name on its own full-width line, then Depth | Response | Remove aligned to the control bottoms. Dialog keeps its 620 px (Dialog `width` is a max-width; without content overflow the dialog shrank to 516 px). Empty list collapses (`:empty`) — review low #9.
- `src/renderer/src/components/music/modulationPanel.tsx` — header button "Remove modulator"; target-row "Remove" is a ghost button with aria-label/title "Stop modulating <name>"; MIDI Controller slider spans two grid columns; target name no longer ellipsised.
- `src/shared/music/modulation.ts` — `modTargetLabel` fallback text only: "Removed effect parameter", "Removed effect dry/wet", "Removed plugin parameter", "Removed plugin dry/wet", "Removed track volume/pan" (no internal prop ids).
- `test/modulation.test.ts` — asserts the plain-language labels for missing insertParam/insertMix/pluginParam/pluginMix and a removed track.
- `planning/app/checks/uireview-mixer-modulation.mjs` — new checks: list `scrollWidth <= clientWidth`; Depth and Controller bars >= 140 px; slider value never overlaps a label / never clipped / labels on one line; "Remove modulator" vs "Stop modulating …"; removed target named in plain words.
- Help: `docs/help/music/modulation.md` (two Remove rows), image `docs/help/music/images/modulation.png` refreshed from `mixer-modulation-light-1440x900.png`, offline help regenerated; docs/MAP.md regenerated.

## Tests (real output)
- `node --import ./test/ts-hooks.mjs --test test/modulation.test.ts`: tests 17, pass 17, fail 0.
- `npm run typecheck`: clean (tsc --noEmit, no output).
- Full `npm test`: tests 5421, pass 5413, fail 0, cancelled 0, skipped 8.
- `npm run build`: ok.
- `npm run docs:map:check` was stale → `npm run docs:map` (2343 inventoried files).

## In-app checks (hw.ps1 check)
- `uireview-mixer-modulation.mjs 1366x768`: passAll (14/14). Dialog 620x621 at 373,74; list clientW 571 = scrollW 571; bars: Depth 275 (x6), Controller 328, Phase 139, Attack 139, Decay 132, Sustain 139, Release 132, Step 1–16 91; collide 0, clipped 0, wrapped 0.
- `uireview-mixer-modulation.mjs 1440x900`: passAll (14/14), same widths, dialog 620x680.
- `mixer-modulation.mjs 1366x768` and `1440x900`: passAll (13/13 each): export delta up 8.40 dB / down −8.40 dB, right 0; off = baseline; one Ctrl Z per drag.
- Shots read by me: `uireview-mixer-modulation-{top,envelope,steps,midi}-mirage-1366x768.png`, `uireview-mixer-modulation-steps-hc-1440x900.png`, `mixer-modulation-light-1440x900.png`. Steps shots exist for all 7 themes at both sizes (`uireview-mixer-modulation-steps-{studio,hardware,light,gray,pink,hc}-{size}.png`).

## Before / after
| # | Element | Before (review) | After | Status |
|---|---|---|---|---|
| 1 high | Step sliders | "Step 1" wrapped, "0%Step 2" collisions, "100%" clipped, 32 px bars | 4x4 grid, label above, 91 px bar, value beside its own bar; collide 0 / clipped 0 / wrapped 0 measured | fixed |
| 2 high | `.mod-list` horizontal scrollbar | present with the Steps card | scrollWidth 571 = clientWidth 571, no bar in shots | fixed |
| 3 medium | Depth / Controller bars | 32 px / 39 px | 275 px / 328 px | fixed |
| 4 medium | Removed target name | "Removed parameter (insertParam)", ellipsised | "Removed effect parameter", whole | fixed |
| 5 medium | Envelope grid | "10 ms" against "Decay" | each value right after its own bar, labels above | fixed |
| 6 medium | Two "Remove" buttons | identical | "Remove modulator" (header) vs ghost "Remove" with aria-label "Stop modulating <name>" | fixed |
| 7 medium | Target row baselines | 3 baselines | name on own line; Depth / Response labels above, controls bottom-aligned | fixed |
| 8 low | Speed/Phase width | 65/61 px | 139 px, full grid cell | fixed |
| 9 low | Empty state space | ~40 px gap | empty list collapses | fixed (not re-shot beyond mixer-modulation-empty) |
| 10–12 low | value font / badge / switches | no change asked | unchanged | n/a |

Remaining minor: envelope "Attack"/"Decay" labels sit ~4 px lower than "Trigger" (select vs slider heights, bottom-aligned row). Minor polish only; per the review-loop cap not queued.

## Follow-ups
- `3712d1b-UIREVIEW-FIX-R12b-EP2-modulation-review` is already queued (no new file).

## Deviations
- `src/shared/offlineHelpPages.generated.ts` and `docs/MAP.md` regenerated (outside Owns, required by the task's help step and the MAP rule).
- Pre-existing dirty files in the worktree (other planning/checks, shots, queue deletions, `test/j2kProbe.scratch.test.ts`, `test/tmpMeasureFrameDrift.test.ts`, line-ending-only `test/fixtures/ui-feature-inventory.json`) were not committed.

Agent: claude-opus

## Re-promotion note (2026-11-20, claude-opus)
The runner re-promoted the stale queue file `3712d1a-FIX-R12b-EP2-modulation-review.md` after the task was finished. The fix commit efb7d9303 and the final review c9851d005 (PASS) are both on HEAD. `modTargetLabel` still returns "Removed effect parameter" (src/shared/music/modulation.ts:766). Re-ran `node --import ./test/ts-hooks.mjs --test test/modulation.test.ts`: tests 17, pass 17, fail 0. No code change. `queue/3712d1b-UIREVIEW-FIX-R12b-EP2-modulation-review.md` is also stale (the review already ran as c9851d005).
Manager: delete planning/queue/3712d1a-FIX-R12b-EP2-modulation-review.md (if it is still there) and planning/queue/3712d1b-UIREVIEW-FIX-R12b-EP2-modulation-review.md.
Result: done
