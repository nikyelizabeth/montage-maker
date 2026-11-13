# Task

Status: queued
Model: haiku
Id: DEBT-flags-1.8.4
Release: 1.8.4
Lane: A
Size: small
Depends: BRANCH-merge
Owns: docs/DEBT.md, docs/FLAGS.md and at most one debt item's code named in the report
Must-not-touch: stable checkout/data, security/encryption code
Tests: typecheck + the test for the touched debt item
Output: commit sha

## Goal
MT-1/MT-3: take ONE bounded item from docs/DEBT.md closest to the touched areas (project file, history, export dialog, command registry) and fix it; if none is relevant record why. Add FLAGS.md rows (retirement criteria) for the feature flags that hide variations/branching until the release (`variations`, `projectBranches`); retire flags whose criteria are met, never a recovery fallback.

## Numbered checkpoints
1. Pick + fix. Done when the debt item is closed with its test or the "none relevant" reason is recorded.
2. Flags. Done when FLAGS.md rows exist with criteria and the code reads the flags in one place.
3. Commit. Done when typecheck + targeted tests pass.

## Binding acceptance and execution
See 00-overview.md binding block.
Commit rule: after tests pass commit on develop as "1.8.4 Variations: DEBT-flags-1.8.4 ... (Claude)"; update STATE before commit/stop.
