# Task

Status: queued
Model: sonnet
Id: REVIEW-1.8.4b
Release: 1.8.4b
Lane: A
Size: medium
Owns: planning/reports/REVIEW-1.8.4b.md; small fixes to release code
Must-not-touch: stable checkout/data, runner/lock/release scripts
Tests: typecheck + tests of every fixed file
Depends: 4998a..4998zd (all 1.8.4b tasks) and the previous release diff base
Output: report + validated SHAs

## Goal
Independent sonnet review of every commit since the previous release against the task files, security first (protected models/textures/frames/caches, lock mid-render, hidden/decoy, hostile glTF/OBJ/track/expression input, expression sandbox escape attempts, GPU resource cleanup, CPU/GPU fallback correctness, preview/export agreement); checks the haiku/small tasks (4998a, 4998zc, 4998zd). Fix small defects, queue bounded follow-ups before QA.

## Numbered checkpoints
1. Collect. Done when each task's commits and acceptance rows are listed.
2. Review. Done when critical/high are closed and accepted findings/deferred risks are recorded in HANDOFF.
3. Commit. Done when fixes are committed with test output quoted.

## Binding acceptance and execution
See planning/replan/proposed-tasks/1.8.4b/00-overview.md binding block.
Commit rule: commit on develop as "1.8.4b 3D: REVIEW-1.8.4b ... (Claude)"; update STATE before commit/stop.
