## STATE (updated 2026-11-07 by Claude)
Last commit: (see git log) UX-ui-qa-gate cp-static: scripts/qa-ui (run, png diff, report), npm run qa:ui, control ratchet, test/ui/qaUi.test.ts
Done: static stages (design-token lint, one-off control ratchet, inventory/shortcut reachability), PNG decode+diff, report writer with severity gating
Next action: write planning/app/checks/qa-ui-harness.mjs (writes planning/app/shots/qa-ui/results.json in the run.mjs result format): per size/scale relaunch via startFresh env MM_TEST_WINDOW_SIZE/MM_TEST_DPR, themes via data-theme/data-skin/data-contrast on <html>, surfaces by clicking nav[aria-label=Workspace]/aria-label=Studio; baselines in test/ui/baselines; axe via node_modules/axe-core/axe.min.js; taskbar/clipping/pop-out/undo checks; then cp5 template wiring and report
Failing: none
Files in progress (uncommitted): none (planning/app/checks/ux-click-count.mjs and Testing/ were dirty on entry, not mine)

# Task

Status: ready
Model: sonnet
Id: UX-ui-qa-gate
Release: 1.6.8
Lane: A
Size: medium
Depends: UX-studio-organization-pass
Owns: scripts/qa-ui, test/ui, package.json (script only), planning/reports
Must-not-touch: native/ audio callback code, export pipeline behaviour

## Goal
Owner directive 2026-11-07 (sections 8-9). Permanent automated UI gate: `npm run qa:ui`, required for 1.6.8 and every later release.

## Checkpoints
1. Visual regression: harness screenshots of every major workspace (Home, Login, Video, Music, Combined, Live, Capture, Image, Documents, Player, Browser, Settings, a dialog, component gallery) x themes (Mirage, Light, High-contrast at minimum; all 8 nightly) x sizes (1366x768, 1920x1080, 3440x1440) x scale (100, 150%); baselines stored; diff threshold; deliberate changes need baseline update in the same commit.
2. Functional: feature reachability vs inventory, shortcut map unchanged vs baseline, keyboard walk, axe-core 0 serious/critical, no element under a simulated taskbar, no clipped toolbar items (overflow used), pop-out + dock + restore round trip, undo/redo consistency on shared actions.
3. Design-standard lint (raw colours/sizes outside tokens, one-off controls) from 3435h slice D included.
4. Output planning/reports/qa-ui-<version>.md with pass/fail and severity; critical/high failures block release.
5. Wire into REVIEW/QA templates for 1.6.8 and future releases (update the release task template used for new releases).
6. Report planning/reports/UX-ui-qa-gate.md; Status: done.


## Required evidence (manager 2026-11-07 08:10)
- Video editor efficiency: measured click/keystroke table for the 12 owner jobs (in-app counter from UX-video-efficiency-c), >=25% fewer overall vs the old flow. If not met, it is a high-severity qa:ui finding that blocks release until fixed or the owner is shown the measured shortfall.
