## STATE (updated 2026-11-11 by Claude)
Last commit: (see git log) FIX-QA-1.6.9-qa-ui-baselines cp1
Done: cp1 (cause: at 150% the OS window frame rounded the content size, shots were 2057x1158 / 2052x1157 / 2886x1392 instead of 2049x1152 / 2880x1620; fixed by pinning the viewport with Emulation.setDeviceMetricsOverride in fresh.mjs shotNow when MM_TEST_WINDOW_SIZE+MM_TEST_DPR are set; all 72 @150 baselines refreshed, 1366@150 re-run 0 fail)
Next action: cp2 - @100 drift rows (home-*, library-*, video/music/combined/split/dialog-command-search): Read old baseline vs new shot per row, refresh only deliberate ones; also the design-tokens lint FAIL (HubView.tsx 4 raw colours, styles.css 1 raw colour + 3 raw fontSize, allowed 0) is a blocking row outside Owns (src/renderer) - needs a fix or a queued task
Failing: lint design-tokens (above); player surface untested (cp3)
Files in progress (uncommitted): none of mine; the tree also holds other agents' dirty planning/ files, not committed

# Task

Status: ready
Model: sonnet
Id: FIX-QA-1.6.9-qa-ui-baselines
Release: 1.6.9
Lane: A
Size: medium
Depends: none
Owns: test/ui/baselines, scripts/qa-ui, planning/reports, planning/CODEX-TASK.md
Must-not-touch: src/main, native, docs/SECURITY.md

## Goal
QA-1.6.9 ran `npm run qa:ui` (pr matrix) on develop and got FAIL: 688 checks, 552 pass, 119 fail, 17 untested, 88 blocking (report planning/reports/qa-ui-1.6.8.md, copy in planning/reports/QA-1.6.9.md). Resolve every blocking item so QA-1.6.9 can be re-run (new Id QA-1.6.9b) with no critical/high.

## Checkpoints
1. @150 scale: all 48 `screenshot size differs from baseline` rows (1366x768 and 1920x1080, mirage/light/hc, every page + gallery). Find out whether the harness at 150% now produces a different window/screenshot size than the stored baselines (harness or Electron change) or whether the baselines are stale. Done when a single stated cause is recorded and `npm run qa:ui -- --only` for one @150 row passes or is explained.
2. @100 drift: home-* (8-10% differ, high), library-* (2-5%, high), plus medium video/music/combined/split/dialog-command-search rows (header/studio-bar region x~26-1291 y35-65). Compare against the deliberate UI changes since the baselines were taken (UX-one-edit-toolbar, studio bars/Undo/Redo, Templates card removal, Library first-run state, music-add-audio). For each row: Read the old baseline and the new shot, confirm the change is deliberate, then refresh ONLY those rows with `--update-baselines`, commit them, and run `node planning/app/restore-baselines.mjs` so no other baseline is left dirty. Any difference that is not explained by a deliberate change is a bug: fix it or queue a fix, never refresh it away.
3. UNTESTED player surface (3 themes x 2 sizes x 2 scales) "not reachable in this window/size": make the harness reach the Player page or record why not.
4. Re-run the full pr matrix (run_in_background + `node planning/app/wait-qa-ui.mjs <ISO start>`), result must be PASS with 0 blocking.

## Manager decisions
- Baselines are refreshed only for rows whose change is deliberate and explained; never to make an unexplained diff pass (CURRENT-RULES baseline rule).
- Review-loop cap applies: at most one UIREVIEW + one fix round for any UI change this produces.
- Full `npm test` before the last commit (CSS/tokens rule).
