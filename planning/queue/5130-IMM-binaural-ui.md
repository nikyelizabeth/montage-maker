# Task

Status: queued
Model: sonnet
Id: IMM-binaural-ui
Release: 1.8.8
Slice: B (headphones)
Lane: A
Size: small
Owns: src/renderer/src/components/music/ (Monitoring panel files), src/shared/commands.ts, docs/help/, docs/help/COVERAGE.md, test/, planning/app/checks/
Must-not-touch: stable checkout/data, runner scripts, engine code
Tests: npm run typecheck; registry/inspector tests; harness check via planning/hw.ps1 check planning/app/checks/<imm-binaural>.mjs; npm test; npm run build
Depends: IMM-binaural-dsp
Output: validated SHA(s), screenshots, planning/reports/IMM-binaural-ui.md

## Goal
A "Headphone monitoring (binaural)" control in the existing Monitoring section: on/off, HRTF source (only licensed ones listed), an "exported audio is unchanged" status line behind a "?" popover. Priority tier: Secondary (Monitoring). Registry command so it is in Ctrl K.

## Checkpoints
1. Platform fit written. Done when command ids and tier listed.
2. Implement + help page + tutorial step. Done when keyboard operation, all themes, UI scale 100/150 and unavailable-device states work; the control is hidden when no licensed HRTF is available (deferral rule).
3. Harness: toggle with a stereo fixture and a 5.1 fixture; read screenshots in every theme; difference table in the report. UIREVIEW named `51301-UIREVIEW-IMM-binaural-ui.md` queued before REVIEW-1.8.8.

Acceptance: planning/replan/IMM-1.8.8-COMMON.md (binding). Commit: `1.8.8 immersive: IMM-binaural-ui ... (Claude)`.
