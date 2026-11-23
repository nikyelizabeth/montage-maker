# Task

Status: queued
Id: FIX-health-complexity-1.8.3
Release: 1.8.3
Lane: A
Model: sonnet
Agents: claude
Size: medium
Overlap-ok: yes
Depends: QA-1.8.3
Owns: src/shared/scene3d/validate.ts; src/shared/scene3d/cpu/rasterize.ts; src/shared/documents/ops.ts; their tests; docs/HEALTH.md baseline only if the functions are split; planning/reports/FIX-health-complexity-1.8.3.md
Must-not-touch: stable checkout/data; publishing; docs/automation/exposed-commands.json; weakening or quarantining any test; health thresholds
Tests: npm run typecheck; the tests covering scene3d and documents ops; npm run health:check
Patent: none

# Goal
`npm run health:check` fails on develop with 3 NEW high-complexity functions (threshold 40):
- src/shared/scene3d/validate.ts::validateScene#1 = 83
- src/shared/documents/ops.ts::applyMindMapOp#1 = 48
- src/shared/scene3d/cpu/rasterize.ts::renderCpu#1 = 46
Split each into smaller pure helpers with identical behaviour (no logic change), so health:check passes without running `--update`.

# Acceptance
- health:check passes (no new serious regression); behaviour tests for scene3d validation, CPU raster output and mind map ops unchanged and green.

# Manager decisions
- Refactor, do not raise the baseline or threshold (that would weaken a gate).
- Not a 1.8.3 caption/podcast change: origin is earlier scene3d / documents work.
