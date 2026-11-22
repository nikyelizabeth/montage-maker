# Task

Status: queued
Model: haiku
Id: SFX-place
Release: 1.8.9
Lane: A
Size: medium
Owns: src/shared/music/ + src/shared/montage/ (placement operation), src/renderer/src/components/, test/, docs/help/
Must-not-touch: stable checkout/data, runner scripts
Tests: npm run typecheck; placement tests; npm test; npm run build
Depends: SFX-search
Output: validated SHA(s), planning/reports/SFX-place.md

## Goal
Convert selected marker/candidate pairs to effects placements via existing import/edit commands: preview timing and target, explicit apply as ONE undo, keep source marker and derived recipe links. Journey: J4.

## Checkpoints
1. Audit import/place commands. Done when listed.
2. Batch apply for N markers. Done when a fixture with N markers yields N placements at expected samples on the Effects route, one undo reverts all, markers and recipe links survive save/reopen, sources unmodified (hash check).
3. Help page + screenshot. Done when shipped.

Acceptance: planning/replan/POST-1.8.9-COMMON.md (binding). Commit: `1.8.9 audio post: SFX-place ... (Claude)`.
