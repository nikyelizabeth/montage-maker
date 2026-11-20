## STATE (updated 2026-11-20 by claude-opus)
Last commit: 117b5bdca FIX-R12b-strip-core-review (fix, on HEAD); this session = re-promotion note only
Done: 1, 2, 3, 4, 5 (all, in 117b5bdca); re-verified stripThumb 4/4 on HEAD
Next action: none; task done (review-loop cap, no follow-up)
Failing: none
Files in progress (uncommitted): none of mine (entry-dirty paths left untouched)

# Task

Status: done
Model: opus
Agents: claude-opus
Id: FIX-R12b-strip-core-review
Release: 1.6.12
Lane: A
Size: small
Depends: UIREVIEW-R12b-strip-core
Owns: src/renderer/src/components/music/fx/stripThumb.tsx, src/renderer/src/components/music/insertStrip.css, src/shared/music/stripThumb.ts, test/stripThumb.test.ts, planning/app/checks/r12b-strip-core.mjs, docs/help/music/strip-mid-side.md, planning/reports/FIX-R12b-strip-core-review.md
Must-not-touch: native/, src/main/automation/, src/shared/automation/, src/renderer/src/ui/ (shared SegmentedControl stays as is), planning/reports/fidelity/SIGNOFF.md, any baseline
Patent: none known
Tests: npm run typecheck; node --import ./test/ts-hooks.mjs --test test/stripThumb.test.ts (+ full npm test before the last commit: CSS change rule 2026-11-10 00:50)

# Goal
Fix the medium differences in planning/reports/UIREVIEW-R12b-strip-core.md for the "Effects on <track>" dialog: strip thumbnails and the Stereo mode segmented control. Add no features and keep the shared SegmentedControl and the tokens.

## Platform fit
- Reuses: the shared SegmentedControl, the fx-param editor grid, and tokens.
- Registers: nothing new.
- Specialised: the strip thumbnail only.
- New shared pattern: none.

## Checkpoints
1. **Stereo mode on one line (review #1, medium).** "Stereo / Mid only / Side only" stays on one line at 1366x768 and 1440x900, at the same height as Detector (Peak / RMS) beside it, with a clear gap (>= the grid gap token) before Dry/wet. Use insertStrip.css only. For example, `.fx-param[data-wide]` spans enough columns for its content, or its segmented buttons get `white-space: nowrap` with the cell growing (`grid-column: span 3` or `1 / -1` when needed). Do not shorten the labels and do not edit the shared ui/ component. Check the gate and parametric EQ editors too, since they share the same grid. Done when: editor-side shots at both sizes (mirage + light + hc), Read by you, show single-line choices at Detector height in all three editors.
2. **Bypassed thumbnail evidence (review #2, medium).** The harness bypasses one row (for example the gate) and shoots `r12b-strip-rows-bypassed-<theme>-<size>.png` in all 7 themes. The bypassed curve must be clearly grey and still visible in Light and HC, and different from the active accent curve. If `--muted` is too faint in any theme, use a stronger existing token. Done when: you Read the bypassed shots in all 7 themes and record one line per theme in the report.
3. **M/S tag never hides the curve end (review #3, low, if cheap).** When the curve's last point is in the bottom-right tag area (for example an EQ low-pass in Side only), place the tag top-right. Decide the corner in shared/music/stripThumb.ts (pure) and add a unit test in test/stripThumb.test.ts.
4. **Keyboard (review #4, low).** The harness checks that Tab reaches the Stereo mode group and Right arrow moves Stereo -> Mid only (one undo step). Record the result.
5. Re-shoot `powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/r12b-strip-core.mjs 1366x768` and `1440x900` after `npm run build`. Read the new images and write planning/reports/FIX-R12b-strip-core-review.md with a before/after table (review # | before | after | fixed?). Update docs/help/music/images/strip-stereo-mode.png (`npm run help:shot`) if it changed, and commit the shots with `git add -f`.

Review-loop cap (CURRENT-RULES 2026-11-10 04:20 and owner 2026-11-13 03:33): no second UIREVIEW for this fix unless a blocking/major defect remains. Minor polish goes to the queue-hold polish backlog.

## Manager decisions (keep them)
- Reviewer decision: Key input "External" (with no source to pick) stays as it is. Help already says it keys from the effect's own input, and 3712aa adds the source picker. Do not hide it here.
- Reviewer decision: the mixer strip insert list does not need an M/S hint. That is out of scope.
- Mid/side is an appended stereoMode choice on the existing processors (builder decision, R12b-strip-core). Do not change the parameter format.
