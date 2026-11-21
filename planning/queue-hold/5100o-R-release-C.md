# Task: 1.8.7 slice C - release (M87-R-release-C)

Status: queued
Model: sonnet
Id: M87-R-release-C
Kind: release
Version: PLANNER-ASSIGN (placeholder; the planner must replace it with a collision-checked version before this can run)
Lane: A
Size: small
Depends: M87-prep-C
Owns: task report only; release-auto.ps1 execution by runner, no script edits
Must-not-touch: stable checkout/data, runner/release scripts, main checkout ..\montage-maker, repo visibility (releases repo stays PRIVATE)
Tests: runner-owned (release-auto.ps1)
Output: runner result copied to planning/reports/M87-R-release-C.md

Preservation: release automation. Binding acceptance: planning/roadmap/drafts/1.8.7/508050-R-release-C.md lines 19-27 and 00-overview.md lines 31-41.

## Goal and acceptance
Runner-only publication through release-auto.ps1 at the activated, collision-checked version, only after the slice C QA and prep are done. Done when the runner result is copied to the report with published artifacts, update metadata and exact result. No hand publication, tag, push, install over Stable, or gate bypass.

Journey: J1, J3, J4 (infrastructure).

## Numbered checkpoints
1. Confirm the version is assigned and collision-free and that QA and prep are done.
2. Let the runner execute release-auto.ps1; copy its result to the report.
3. Commit the report only; update STATE first.

## Manager decisions
- Held in queue-hold; the planner must replace the Version placeholder before promotion.
- Runner owns publication.
