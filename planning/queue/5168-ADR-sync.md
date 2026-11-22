# Task

Status: queued
Model: sonnet
Id: ADR-sync
Release: 1.8.9
Lane: A
Size: medium
Owns: src/shared/music/ (sync-to-original files), src/renderer/src/components/ (sync preview), test/, docs/help/
Must-not-touch: stable checkout/data, runner scripts; never alter source audio; no silent time-stretch
Tests: npm run typecheck; new sync tests; npm test; npm run build
Depends: ADR-recovery
Output: validated SHA(s), planning/reports/ADR-sync.md

## Goal
Sync a selected ADR take to its preserved original using existing source/timebase and edit operations: preview offset, explicit apply/revert. Journey: J4.

## Checkpoints
1. Choose the alignment method already present (cross-correlation in analysis code, if any); if none, a bounded offset estimator on the existing analysis path, no new dependency. Done when recorded with its limits.
2. Known-offset fixtures at 24 and 30000/1001 fps place within the documented sample/frame rounding rule; originals and recipe preserved; save/reopen and undo round-trip; ambiguous alignment requires user choice. Done when tests pass.
3. UI preview/apply/revert, help page, real screenshot. Done when shipped and output quoted.

Acceptance: planning/replan/POST-1.8.9-COMMON.md (binding). Commit: `1.8.9 audio post: ADR-sync ... (Claude)`.
