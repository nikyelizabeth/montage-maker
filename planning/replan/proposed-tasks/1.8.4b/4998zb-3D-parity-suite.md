# Task

Status: queued
Model: sonnet
Agents: claude
Id: 3D-parity-suite
Release: 1.8.4b
Lane: A
Size: medium
Depends: 3D-security-lock-tests
Owns: test/scene3dParity*.test.ts, test/fixtures/scene3d/ (generated scenes), package.json (script `test:parity3d` only), planning/reports/3D-parity-suite.md
Must-not-touch: stable checkout/data, renderer logic (report differences, do not tune tolerances to pass)
Tests: the parity suite; typecheck; one in-app GPU run via planning/hw.ps1 (GPU renders go through hw.ps1, desktop test-window mode)
Output: commit sha, tolerance table
Patent: none

## Goal
Permanent regression suite pinning agreement for deterministic scenes: CPU vs GPU, preview vs export, real-time vs offline, layer view vs node view, with the documented per-operation tolerances from the ADR (quoted in the test names). Scenes: flat layer in 3D, camera move, DOF, lit PBR sphere grid, shadows, extruded text, imported glTF fixture, motion blur streak, expression-driven property, node graph equivalent. Tolerances are never widened to make a test pass: a failure is a bug report in the report and a follow-up task.

## Numbered checkpoints
1. Fixtures. Done when all scenes are generated in-test (no binary downloads) and the CPU renderer is byte-stable across runs.
2. Comparisons. Done when each comparison pair runs and the measured max/mean error per scene is in the tolerance table.
3. Gate. Done when `npm run test:parity3d` exists and is listed in the release QA task checklist.

## Binding acceptance and execution
See 00-overview.md binding block.
Commit rule: commit as "1.8.4b 3D: 3D-parity-suite ... (Claude)"; update STATE before commit/stop.
