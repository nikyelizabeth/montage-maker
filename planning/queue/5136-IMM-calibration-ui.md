# Task

Status: queued
Model: sonnet
Id: IMM-calibration-ui
Release: 1.8.8
Slice: C (interchange and calibration)
Lane: A
Size: medium
Owns: src/renderer/src/components/music/ (Monitoring / Speaker setup files), src/shared/commands.ts, docs/help/ (Speaker setup page), docs/help/COVERAGE.md, test/, planning/app/checks/
Must-not-touch: stable checkout/data, runner scripts, engine code
Tests: npm run typecheck; registry tests; harness via planning/hw.ps1 check planning/app/checks/<imm-calibration>.mjs; npm test; npm run build
Depends: IMM-calibration-model
Output: validated SHA(s), screenshots, planning/reports/IMM-calibration-ui.md

## Goal
Speaker setup for N-channel layouts: per-speaker output picker, trim, distance/delay, test tone per speaker (pink noise burst at a safe low level with a clear stop), shown in the existing Speaker setup panel. Priority: Secondary (Monitoring); Rare: bass management details.

## Checkpoints
1. Platform fit written; command ids listed.
2. Implement UI + help + tutorial (J4 sound-mix subflow). Done when keyboard + numeric entry work for every field, test tone is level-capped and stops on blur/close, all themes and 100/150% scales render, small windows scroll rather than clip.
3. Harness: 5.1 fixture, set trim/delay, reopen project, values persist; read screenshots in every theme, difference table. UIREVIEW `51361-UIREVIEW-IMM-calibration-ui.md` queued before REVIEW-1.8.8.

Acceptance: planning/replan/IMM-1.8.8-COMMON.md (binding). Commit: `1.8.8 immersive: IMM-calibration-ui ... (Claude)`.
