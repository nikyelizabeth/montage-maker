# Task

Status: queued
Model: sonnet
Id: FIX-CE-3pt-ui-review
Release: 1.6.18
Lane: A
Size: small
Depends: UIREVIEW-CE-3pt-ui
Owns: src/renderer (SourceMonitor.tsx, components/sourceMonitor.css, pointEditUi.ts only), planning/app/checks/CE-3pt-ui-shots.mjs, docs/help/video (three-four-point-edits + its images)
Must-not-touch: native/, planning/reports/fidelity/SIGNOFF.md, baselines (unless manager-signed)

# Goal
Fix differences from planning/reports/UIREVIEW-CE-3pt-ui.md.

## Checkpoints
1. Edit strip never clipped at 1366x768: keep it visible (sticky/own row below the scrolling picture area or reduce picture height). Done when the shot shows the strip fully inside the Source panel.
2. Render Insert / Overwrite / Replace / Fit to fill with the shared Button/Toolbar styles (border, fill, hover, focus ring, disabled when no source/marks), with tooltips showing the registry shortcut. Done when shots in Mirage, Light and HC show clearly button-styled controls.
3. Extend the harness check to shoot a drag in progress (ghost + target lane + program marks) and the HC focus ring on a strip button; refresh docs/help images. Done when shots show the ghost.
4. typecheck + test/pointEditUi.test.ts + test/uiReachability.test.ts; commit `(Claude)`.

## Manager decisions
- Registry commands, keys and one-undo behaviour unchanged. Review-loop cap: queue one follow-up review `3799a051b-UIREVIEW-CE-3pt-ui.md` (Opus) only if a high/medium defect remains after this fix.
