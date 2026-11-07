## STATE (updated 2026-11-07 by Claude)
Last commit: see git log (UX-ui-qa-gate-d final)
Done: ALL checkpoints (cp0 flake fixed via STABILIZE + baselines, cp3 typecheck/npm test 2688 pass/build, report planning/reports/UX-ui-qa-gate-d.md). cp1 (drivers() in qa-ui-harness.mjs: popout-dock-restore + undo-redo add title / add transition / clip volume all pass via `--matrix=smoke --drivers-only`; new flag --drivers-only); cp2 (taskbarAndScale(): window moved/resized via window.moveTo/resizeTo into a 1280x720 corner of the work area, popups inside; uiScale 150 via Preferences > Accessibility, 12 surfaces layout pass)
Next action: none (task done); REVIEW-1.6.8 repeats the pr matrix twice
Failing: none known
Files in progress (uncommitted): planning/CODEX-LOG.md, planning/app/checks/ux-click-count.mjs, queue/3435h5b deletion, Testing/ (all pre-existing, not mine, not committed)

# Task

Status: done
Model: sonnet
Id: UX-ui-qa-gate-d
Release: 1.6.8
Lane: A
Size: medium
Depends: UX-ui-qa-gate-c
Owns: scripts/qa-ui, test/ui, planning/app/checks/qa-ui-harness.mjs, src/renderer/src (accessibility fixes only), planning/reports, docs/FLAKY.md, docs/QA-UI.md
Must-not-touch: native/ audio callback code, export pipeline behaviour, any feature removal or hiding

## Goal
Remainder of UX-ui-qa-gate-c. Done there: surfaces reached (Home, Montage, Music, Combined, Library, Convert, Split, Jobs, Browser, Command Search, Preferences, Profile, Player), pr baselines refreshed, click-count stage, nightly docs (docs/QA-UI.md). Remaining: the two drivers, the taskbar/scale checks, the final full test + build and report.

## Checkpoints
0. Flake: two identical pr runs still differ by 0.29-0.38% on a few screens (video-light/combined-hc 1366x768, jobs-* 1920x1080; see docs/FLAKY.md). Save the actual and baseline PNG of one failing pair, locate the changing region (diff bounding box), mask only that region in the harness (or fix the source if it is a real nondeterminism). Done when two consecutive `--matrix=pr` runs report 0 fail.
1. Drivers in qa-ui-harness.mjs (replace the NOT_DRIVEN entries `popout-dock-restore`, `undo-redo-shared-actions`): pop-out + dock + restore round trip (project JSON and layout unchanged after the round trip) and undo/redo consistency through real Ctrl Z / Ctrl Shift Z for add title, add transition, clip volume (project JSON after undo equals before, after redo equals after). Done when results.json lists each as pass/fail, never "untested".
2. Taskbar rule: restore the window to a work area smaller than the display (dev-only setBounds check, test hooks only) and assert menus, popovers and toasts stay inside the visible area; run the layout checks at uiScale 150 (Preferences > Accessibility) at 1366x768. Done when both are results.json rows.
3. Full `npm test` + `npm run build`, `npm run qa:ui` (pr) with no critical/high open; report planning/reports/UX-ui-qa-gate-d.md; Status: done.

## Manager decisions (already made)
- Same as UX-ui-qa-gate-c: baselines in test/ui/baselines, 8/255 tolerance, 0.2% medium / 2% high; unreachable = "untested" (medium).
- Login, Live, Capture, Image and Documents have no command/window/flag in this build: they stay "untested: not present" (medium) and a release that adds one adds its driver.
- Harness freezes animations/transitions/caret (style `qa-freeze`) before shots; do not add masks unless a diff still changes between identical runs.
- Accessibility fixes never remove, hide or reorder a feature.


Manager note 2026-11-07 14:08 PT (time box): commit now, write planning/reports/qa-ui-<version>.md with pass/open findings and severity, hand leftovers to queue/3445-REVIEW-1.6.8.md under "Hand-off from qa:ui gate", set Status: done, and finish WITHOUT leaving any background process running (CURRENT-RULES). No further qa-gate follow-up.
