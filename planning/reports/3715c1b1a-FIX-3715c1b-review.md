# 3715c1b1a-FIX-3715c1b-review

Journey status: Music Studio › mixer › hardware insert unchanged in function; the shared-mode icon now reads as a warning and meets the hit target. No journey stage regressed.

Agent: claude-opus
Result: done (D1, D2, D5 fixed and evidenced; D3 and D6 measured, fix needs shared files outside this task's Owns → follow-up 3715c1b1aa)

## What / why
Fixes for planning/reports/UIREVIEW-3715c1b.md (FAIL: D1 + D2 medium).
Touched modules: renderer shared icon set (`components/icons.tsx`), Music FX editor (`components/music/fx/InsertEditor.tsx`, ping-row icon only), harness check, help page.
- D1: new `warning` glyph (triangle + "!", same 16-grid/1.4 stroke as the set) in `icons.tsx`; the shared-mode icon uses it instead of `help`. `data-icon="warning"` on the wrapper.
- D2: the focusable wrapper is `inline-flex`, centred, `min-width/min-height: var(--hit-target-min)` (inline style with the token, same pattern as ClipGainLane.tsx; no CSS file in Owns, no raw px).
- D5: `hw-insert-shared-warning.mjs` takes an optional scale argument (`1366x768 1.5` or `150`) via `MM_TEST_DPR` (pattern of b9e-run / CE-jl-cuts); shots get a `-150` suffix.
- D3/D6: the check now measures tooltip-vs-rate-warning overlap and warn text contrast (computed colours, WCAG formula) and prints them as INFO lines.
- Help: hardware-insert.md says "a warning icon (a triangle with "!")"; help shot refreshed from the Light 1366x768 shot.

## Commits
- see CODEX-LOG line / Output (this commit)

## Tests (real output)
- `node --import ./test/ts-hooks.mjs --test test/hardwareInsertEditor.test.tsx`: tests 5, pass 5, fail 0 (new asserts: icon path === ICON_PATHS.warning, !== help; min-width/min-height = var(--hit-target-min)).
- `npm run typecheck`: clean.
- `npm run build`: built (main 3.43 s, renderer 5.84 s).
- Full `npm test`: first run exited 1; the failing test name was cut off in the truncated output (the hardware/insert tests visible in it all passed). Rerun of the identical suite with `--test-reporter=dot`: exit 0, no failures. Recorded here as an unidentified flake (could not name it, so not added to docs/FLAKY.md, which is outside Owns and was already dirty in the worktree).
- `npm run docs:map:check`: stale (digest only) → `npm run docs:map` (2752 files), MAP digest line committed.

## In-app checks (planning/hw.ps1 check planning/app/checks/hw-insert-shared-warning.mjs)
1366x768 100 %: `"passAll": true`, 18 PASS. 1366x768 150 %: `"passAll": true`, 18 PASS. Key lines (100 %):
```
PASS mirage: icon focus box >= 24x24 (hit target) {"l":492.1,"t":391,"r":516.1,"b":415,"w":24,"h":24}
PASS mirage: Ping row height unchanged by the icon {"with":105.4,"without":105.4}
PASS mirage: rate warning inside the editor, not clipped {"l":435,"t":421.1,"r":631,"b":454.7,"w":196,"h":33.6}
INFO light: tooltip covers rate warning = true; warn contrast 3.47:1 (rgb(154, 91, 0) on color(srgb 0.802549 0.81098 0.832353) of fx-editor)
INFO hc: tooltip covers rate warning = true; warn contrast 5.18:1 (rgb(224, 160, 48) on color(srgb 0.216667 0.216667 0.243333) of fx-editor)
INFO mirage: tooltip covers rate warning = null; warn contrast 4.59:1 (rgb(224, 160, 48) on color(srgb 0.235294 0.249804 0.283333) of fx-editor)
```
150 %: icon 24x24, row 104.7 with = 104.7 without, warning inside the editor in all three themes; same INFO values.
Shots (Read): planning/app/shots/hw-insert-shared-warning-{mirage,light,hc}-1366x768.png and -1366x768-150.png. The triangle is clearly different from the "Custom settings ?" help button in Light, Mirage and HC; the 150 % rate warning wraps on two lines inside the editor, nothing clipped.

Deviation (D2 "versus a backend with no icon (asio) in the same run"): the null test device always reports wasapi-shared, so the no-icon layout is measured by hiding the icon's anchor in the same page (exactly the asio/exclusive DOM, which renders no icon), then restoring and re-focusing it for the shot.

## Difference table (UIREVIEW-3715c1b)
| # | element | review | app now | status |
|---|---|---|---|---|
| D1 | shared-mode glyph | help "?" | warning triangle "!" (amber) | fixed |
| D2 | hit target | ~19-20 x 22 px | 24 x 24 px, row height unchanged | fixed |
| D3 | tooltip covers rate warning | yes | still yes (measured) | open → 3715c1b1aa: shared Tooltip has no placement option; Popup.tsx/popover.ts not in Owns |
| D4 | raw status sentence | low, out of scope | unchanged | not in scope (reviewer decision) |
| D5 | 150 % evidence | untested | shot + checked, wraps inside the editor | fixed |
| D6 | Light warn contrast | not measured | 3.47:1 (Mirage 4.59, HC 5.18) | below 4.5:1; no warn-text token exists → 3715c1b1aa (task said: no new token here) |

## Codex decisions
- D3 not forced through a layout change of the rate warning (would change the editor's existing "Not compensated" line too) and not by editing the shared Tooltip outside Owns; follow-up adds an optional `side` with the default unchanged.
- The full-suite flake is reported, not retried a third time.

## Follow-ups
- planning/queue/3715c1b1aa-FIX-hw-insert-tooltip-side-warn-contrast.md (D3 + D6).
- planning/queue/3715c1b1b-UIREVIEW-3715c1b1a.md (review after both; review-loop cap: remainder to queue-hold).

## Dirty paths on entry (not committed by this task)
docs/FLAKY.md, docs/HEALTH.md, docs/journeys/results/1.6.16.*, planning/ALERT-A-stray-renderer-music-folder.md (deleted), planning/CODEX-TASK.md (pre-existing edits), several planning/app/checks/*.mjs and many planning/app/shots/*.png from other tasks.
