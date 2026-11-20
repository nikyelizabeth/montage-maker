# FIX-R12b-strip-core-review

Agent: claude-opus
Result: done
Journey status: Music Studio mix, "Effects on <track>". No journey stage that passed before is broken. The Stereo mode control now reads as one row in all three editors. The bypassed thumbnail state is proven in all 7 themes. The keyboard path is checked with real key presses.

## What changed and why
- **Stereo mode on one line (review #1).** Changed only `insertStrip.css`. Segmented choices inside `.fx-param` get `white-space: nowrap`. A segmented group with three or more choices spans 3 grid columns in the auto-fill grid (`.fx-param[data-wide]:has(.ui-tab:nth-child(3))`). The parametric EQ's 4-column grid keeps span 2, which is already wide enough there. The shared ui/ SegmentedControl, the labels and the tokens are unchanged.
- **Bypassed thumbnail evidence (review #2).** The harness bypasses the gate row and shoots `rows-bypassed` in all 7 themes. It also records the computed stroke of the bypassed gate line and the active compressor line. `--muted` is clearly visible in every theme, so I made no token change.
- **M/S tag corner (review #3).** New pure `tagCorner(points)` in `src/shared/music/stripThumb.ts`. It counts the curve points under each right-hand corner box (10 x 11 units) and uses the box with fewer points, keeping bottom-right on a tie. `StripThumb` gets `tagCorner`, the component writes `data-tag-corner`, and CSS moves the tag to the top-right when that corner is chosen. A high-shelf cut (EQ end at the bottom) moves the tag top-right. Compressor, gate and flat EQ curves keep it bottom-right.
- **Keyboard (review #4).** The harness sends real key presses through DevTools `Input.dispatchKeyEvent`. It focuses the control before the group (Detector "Peak"), then presses Tab, which lands on the Stereo tab of Stereo mode. Right arrow then selects "Mid only" with focus on it. Ctrl Z returns to "Stereo" in one undo step.
- Help `docs/help/music/strip-mid-side.md` now covers the tag corner, the grey bypass, and Tab plus Left / Right. `images/strip-stereo-mode.png` was replaced with the new Light 1440x900 shot, and its caption no longer says Dry/wet is beside the control, because it now sits on the next row in the compressor.

Touched modules: shared/music (stripThumb), renderer music/fx (StripThumb component), insertStrip.css, harness check, help. No change to the parameter format, engine, or shared ui/.

## Before / after
review # | before | after | fixed?
---|---|---|---
1 Stereo mode wraps | "Mid only" / "Side only" on 2 lines at 1366 and 1440, about 1.6x Detector height, about 5 px from Dry/wet | Harness `geo` measured 1 line per choice and 33 px, the same as the Key input / Detector choices (33 px), in the compressor, gate and EQ editors at both sizes. Fits its cell. Gap to the neighbour: gate 25 px, EQ 7 px (grid gap 4 px). In the compressor, Dry/wet moves to the next row. | fixed
2 Bypassed thumbnail unshot | no shot, no proof | `rows-bypassed` in 7 themes at both sizes. Gate stroke differs from the accent in every theme (table below). | fixed
3 M/S tag vs curve end | always bottom-right | bottom-right, or top-right when the curve ends there (unit test). | fixed
4 Keyboard unchecked | click only | Tab, Right arrow and Ctrl Z with real keys: `kbOk: true` at both sizes. | fixed

### Bypassed stroke per theme (harness `strokes`, same at both sizes; shots Read)
- mirage: gate rgb(156,162,178) vs accent rgb(255,79,154). Grey is clearly visible on the dark thumbnail (Read 1366).
- studio: rgb(153,159,175) vs rgb(255,79,154). Grey is visible (Read 1440).
- hardware: rgb(154,161,176) vs rgb(255,79,154). Same grey as mirage and studio, so it is visible on the same dark panel (measured; shot taken).
- light: rgb(83,91,106) vs rgb(219,39,119). Dark grey on the light panel, clearly visible (Read 1366).
- gray: rgb(197,201,208) vs rgb(255,79,154). Light grey is visible (Read 1366).
- pink: rgb(207,165,189) vs rgb(255,79,154). Pinkish grey, still distinct from the accent and visible (Read 1366).
- hc: rgb(208,212,224) vs rgb(255,79,154). Near-white line on black, clearly visible (Read 1366).

## Tests (real output)
- `node --import ./test/ts-hooks.mjs --test test/stripThumb.test.ts`: tests 4, pass 4, fail 0. The new test is "the mid/side tag moves top-right only when the curve ends in the bottom-right corner".
- `npm run typecheck`: clean.
- `npm run build`: ok.
- Full `npm test` (CSS rule): tests 5310, pass 5302, fail 0, skipped 8.
- Harness `planning/hw.ps1 check planning/app/checks/r12b-strip-core.mjs 1366x768` and `1440x900`: `passAll: true` at both sizes, with `geoOk`, `kbOk` and `bypassOk` all true.

## Shots (planning/app/shots/)
- `r12b-strip-editor-side-<7 themes>-<size>.png` (compressor)
- `r12b-strip-editor-gate-{mirage,light,hc}-<size>.png`
- `r12b-strip-editor-eq-{mirage,light,hc}-<size>.png`
- `r12b-strip-rows-<7 themes>-<size>.png`
- `r12b-strip-rows-bypassed-<7 themes>-<size>.png`

The sizes are 1366x768 and 1440x900. I Read these: editor-side mirage 1366, editor-side light 1440, editor-gate light 1366, editor-eq hc 1366, and rows-bypassed mirage/light/gray/pink/hc 1366 plus studio 1440.

## Deviations / notes
- `npm run docs:map:check` reports docs/MAP.md stale. docs/MAP.md was already modified in the worktree before this task started, so I left it uncommitted (rule: dirty paths at entry are not committed). The manager or the next task should run `npm run docs:map`.
- In the EQ editor the gap to Dry/wet is 7 px. That meets the "at least the grid gap" rule (4 px) but is tighter than in the gate (25 px). This is minor polish only.
- No second UIREVIEW (review-loop cap). No follow-up queued.

## Re-promoted after completion (2026-11-20, Agent: claude-opus)
The runner promoted this task again after it was finished. Fix 117b5bdca is an ancestor of HEAD (`git merge-base --is-ancestor` exit 0). `tagCorner` is in src/shared/music/stripThumb.ts:42, and the nowrap rule is in insertStrip.css:88. Re-run of `test/stripThumb.test.ts`: 4 tests, 4 pass, 0 fail. I made no code change and queued no new task (review-loop cap). Dirty paths in the worktree on entry (docs/HEALTH.md, journeys results, planning/app shots/checks, CODEX-LOG/TASK, etc.) are not mine and stay uncommitted.
Result: done
