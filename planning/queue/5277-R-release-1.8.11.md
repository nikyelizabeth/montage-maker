# Task

Status: queued
Model: sonnet
Id: R-release-1.8.11
Release: 1.8.11
Kind: release
Version: 1.8.11
Lane: A
Size: small
Owns: planning/reports/ release result only; the runner owns publishing
Must-not-touch: stable checkout/data; runner/release scripts; unrelated modules
Tests: runner release-result evidence (release-auto.ps1 runs the full suite, typecheck, build, smoke start)
Depends: prep-1.8.11; latest QA Result: done
Output: planning/reports/R-release-1.8.11.md (copy of planning/release-result.md)

## Goal
Runner-only: existing release-auto.ps1 `-Version 1.8.11` after current map/collision checks. The agent never publishes, pushes, tags or installs stable, and never weakens a gate. Releases publish as private pre-release/draft per CURRENT-RULES (repo stays private).

## Numbered checkpoints
1. Audit (shared): QA/prep reports exist and no critical/high is open.
2. Release. Done when: runner result shows the correct platform artifacts/update metadata and no critical/high; planning/release-result.md copied to the report. On failure keep the evidence and stop the release line; never fabricate a publication.
3. Verify and commit (shared).

## Shared acceptance
Read planning/replan/1.8.11/SHARED-ACCEPTANCE.md in full (binding).
