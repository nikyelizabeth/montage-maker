# Task

Status: queued
Id: MC-switch-harness
Release: 1.8.1
Lane: A
Model: sonnet
Agents: claude
Size: medium
Overlap-ok: yes
Depends: MC-switch-export
Owns: planning/app/checks/mc-switch-ui.mjs (new); planning/app/shots/mc-switch-*; planning/reports/MC-switch-harness.md; src/renderer/src/components/MulticamBar.tsx and `.tl-mc-*` CSS only for defects the check finds
Must-not-touch: docs/help (B); docs/automation/exposed-commands.json; stable data; runner; sequence tab files
Tests: npm run typecheck; the harness check via `planning/hw.ps1 check planning/app/checks/mc-switch-ui.mjs 1366x768`; node --import ./test/ts-hooks.mjs --test test/multicam-*.test.ts test/multicamParity.test.ts
Patent: none

# Goal
Close the in-app part of MC-switch-export (everything else there is done and committed: ops, commands, switch bar, render/preview expansion, reference audio, decoded-frame parity at 25 and 29.97 fps, full `npm test` and `npm run build`).

# Checkpoints
1. Check script: copy a fixture project to %TEMP% (never the shared one), patch `arrangement.multicam` (one group, two angles, offsets) and add a host clip with `multicamRef` (the app has no UI to create a group or host clip yet), open it, confirm the switch bar shows. Done when the bar is visible with one button per angle and one screenshot is saved to planning/app/shots/.
2. Switch + undo + reopen: click angle 2, check the lane expands (`__mmPreview` effective arrangement), Ctrl+Z restores, redo, save, close, reopen and confirm the switch survived; toggle audio mode and check `audioFrom`. Done when all PASS lines are quoted in the report.
3. Fix any defect found (keep to the Owns list), re-run, commit, report with `Agent: Claude`.

# Manager decisions
- Creating a group or host clip from the UI is NOT in this task (that is MC-sync's UI follow-up); the check patches the project file.
- Protected-project and decoy denial for the new ops stay covered by the existing ops tests.
