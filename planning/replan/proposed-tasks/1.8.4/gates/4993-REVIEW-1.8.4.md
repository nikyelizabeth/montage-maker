# Task

Status: queued
Model: sonnet
Id: REVIEW-1.8.4
Release: 1.8.4
Lane: A
Size: medium
Owns: planning/reports/REVIEW-1.8.4.md; small fixes to release code
Must-not-touch: stable checkout/data, runner/lock/release scripts
Tests: typecheck + tests of every fixed file
Depends: 4962..4989 (all 1.8.4 tasks) and the previous release diff base
Output: report + validated SHAs

## Goal
Independent sonnet review of every commit since the previous release against the task files, security first (encryption of variations/branches/conflict data, lock mid-merge, hidden/decoy, backup-before-merge, preview/export resolver agreement); checks the haiku tasks (4962, 4986, 4987). Fix small defects, queue bounded follow-ups before QA.

## Numbered checkpoints
1. Collect. Done when each task's commits and acceptance rows are listed.
2. Review. Done when critical/high are closed and accepted findings/deferred risks recorded in HANDOFF.
3. Commit. Done when fixes are committed with test output quoted.

## Binding acceptance and execution
See planning/replan/proposed-tasks/1.8.4/00-overview.md binding block.
Commit rule: commit on develop as "1.8.4 Variations: REVIEW-1.8.4 ... (Claude)"; update STATE before commit/stop.
