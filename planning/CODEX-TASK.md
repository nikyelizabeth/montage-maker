## STATE (updated 2026-11-14 by Claude)
Last commit: see git log (FIX-QA-1.6.11-ui-gate)
Done: cp1 design tokens, cp3 baselines (24 music/settings rows), cp4 pictureOutput cycle, cp5 tests+report
Next action: owner dismisses the Bitdefender toast and re-runs browser-real-clicks; then 3600os2f (health) and QA-1.6.11b run from the queue
Failing: browser real OS clicks (bookmarkMenus.onBar false: Bitdefender toast covers the context menu)
Files in progress (uncommitted): none of mine (planning/app/shots PNG noise only)

# Task

Status: done
Depends: none
Model: sonnet
Id: FIX-QA-1.6.11-ui-gate
Release: 1.6.11
Lane: A
Size: medium
Owns: src/renderer/src/components/music/beatMapPanel.css, src/renderer/src/components/music/insertStrip.css, src/renderer/src/PictureOutputApp.tsx, src/shared/pictureOutput.ts, src/shared/pictureOutputOverlays.ts, test/ui/baselines (only deliberate rows), planning/reports/FIX-QA-1.6.11-ui-gate.md
Must-not-touch: stable 1.2.0, encryption/recording code

## Goal
Clear the blockers found by QA-1.6.11 (see planning/reports/QA-1.6.11.md) so QA can be re-run as QA-1.6.11b.

## Checkpoints
1. Design tokens: replace raw colours/font sizes in beatMapPanel.css (1 colour), insertStrip.css (2 fontSize), PictureOutputApp.tsx (6 colours, 2 fontSize) with tokens. Done when `npm run qa:ui` lint design-tokens row passes.
2. `browser real OS clicks` driver check: run it alone via hw.ps1, find the failing flag (the QA report cut it off), fix the cause (or the check if it is a harness problem, never weakening it). Done when the check exits 0.
3. Visual diffs: for settings (1920x1080 @100/@150, 3 themes, 2.04-2.26% vs 2%) and music/settings medium rows, look at both shots; if the change is a deliberate recent UX change, update only those baselines then run `node planning/app/restore-baselines.mjs` for the rest; if it is a defect, fix it. Done when the visual rows pass or are explained row by row in the report.
4. Health: remove the new `pictureOutput.ts` <-> `pictureOutputOverlays.ts` cycle (move shared types into one file); list the 17 new high-complexity functions in the report and queue a refactor follow-up for those in music components rather than re-baselining.
5. Full `npm test` once, then commit; write the report; queue QA-1.6.11b (re-run of QA-1.6.11) after this task.

## Manager decisions
- Do not run `health:check --update` to hide regressions; a baseline update needs a manager decision.
- No baseline refresh to make an unexplained diff pass.
