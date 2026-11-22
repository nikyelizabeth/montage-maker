# Task

Status: queued
Model: sonnet
Id: R-release-1.8.11c
Release: 1.8.11c
Kind: release
Version: 1.8.11c (the manager replaces this with the real semver at prep-1.8.11c; no free slot, as for 1.8.4b)
Lane: A
Size: small
Owns: planning/reports/ release result only; the runner owns publishing
Must-not-touch: stable checkout/data; runner/release scripts; unrelated modules
Tests: runner release-result evidence
Depends: prep-1.8.11c; latest QA Result: done
Output: planning/reports/R-release-1.8.11c.md (copy of planning/release-result.md)

## Goal
Runner-only release (CURRENT-RULES: release gate stays in queue-hold until PREP is done; the manager moves it to planning/queue). Agent never publishes, pushes, tags or installs stable.

## Numbered checkpoints
1. Audit (shared).
2. Release. Done when: runner result shows correct artifacts and no critical/high; planning/release-result.md copied to the report; on failure keep evidence, stop the line.
3. Verify and commit (shared).

## Shared acceptance
Read planning/replan/game-audio/SHARED-ACCEPTANCE.md in full (binding).
