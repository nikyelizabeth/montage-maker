# Task

Status: queued
Model: sonnet
Id: conform-apply
Release: 1.8.9
Lane: A
Size: medium
Owns: src/shared/music/ + src/shared/montage/ (apply operation), src/renderer/src/components/, test/, docs/help/
Must-not-touch: stable checkout/data, runner scripts; no new data-engine adoption
Tests: npm run typecheck; conform-apply tests; npm test; npm run build
Depends: conform-plan
Output: validated SHA(s), planning/reports/conform-apply.md

## Goal
Apply a reviewed conform plan transactionally through the existing operation/undo layer; preserve originals, intentional overrides, unmapped items and take identity. Journey: J4.

## Checkpoints
1. Atomic operation: all-or-nothing apply, one undo. Done when a failing mid-apply fixture leaves the project unchanged.
2. Overrides/unmapped/take identity retained; originals hash-identical; save/reopen/undo round trip; newer-format refusal retained. Done when tests pass.
3. Backup before apply (existing mechanism), help page, screenshot. Done when quoted.

Acceptance: planning/replan/POST-1.8.9-COMMON.md (binding). Commit: `1.8.9 audio post: conform-apply ... (Claude)`.
