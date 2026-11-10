# Task
Status: proposed
Model: sonnet
Agents: claude,cursor
Id: R12b-pro-readiness
Release: 1.6.12
Requested: 2026-11-10 (PLAN-1.6.12-expand; manager places)
Lane: A
Size: medium
Depends: R12a-contract-audit; existing QB reports
Owns: docs/benchmarks/, planning/reports/, follow-up fix task files under this pack only
Must-not-touch: stable checkout/data; runner/release scripts; planning/queue; planning/queue-b; unrelated modules; claiming professional without passes
Tests: measure R1-R9 per PRO-READINESS-CHECKLIST; QUIET for soaks
Start-NOW: yes (matrix + gaps)
Cursor-suitable: partial

# Goal
PRO-READINESS: R1–R7 must pass for 1.6.12 claims; R8 8h soak + R9 A/V sync measured (fail → fix task, never skip). Update status table with evidence paths.

## Checkpoints
1. Rebuild matrix from current QB evidence (tested vs untested). Done when table in report.
2. Schedule/execute measurable items available on this PC (QUIET). Done when quoted results; failures spawn fix tasks in this pack.
3. Block release marketing language until passes. Done when QA gate references this report.

## Binding rules (every task)
- ONE PROJECT, MULTIPLE CREATIVE WORKSPACES, NO LOSS OF WORK; music optional section; workspace switch never stops recording/plugin state/exports.
- Read docs/MAP.md + touched module README/contracts before code; narrow Owns to audited symbols; reuse docking/Inspector/Library/Player/jobs/ops/undo/encryption/tokens.
- No protected plaintext on disk/shared cache; no keys/profile in audio service; RT thread never waits on IPC/disk/locks/renderer; video-only never starts audio service.
- Licence-clean only; no GPL in proprietary builds without owner review; no purchases; codec changes update docs/CODEC-LICENSING.md + notices.
- User-visible feature ships docs/help + COVERAGE + harness shots; new journey stage gets tutorial. Platforms: Win/macOS/Linux or honest tested vs unverified.
- Commit rule: after relevant tests pass, commit on develop (or assigned lane branch) with "<release> <area>: <Id> ... (<Agent>)"; never leave finished work uncommitted.
- Unfinished controls stay dark/labelled; never mark mocks done.
